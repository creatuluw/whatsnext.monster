import { db } from "$lib/server/db";
import { tasks, complexityReports } from "$lib/server/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { completeWithFallback } from "$lib/server/ai/factory";
import { buildTaskExpansionPrompt } from "$lib/server/ai/prompts";
import { afterExpand } from "$lib/server/sync/hooks";

export const POST: RequestHandler = async ({ params, request }) => {
  const taskId = Number(params.taskId);
  const projectId = Number(params.id);
  const body = await request.json();
  const numSubtasks = body.numSubtasks || 5;
  const force = body.force || false;
  const research = body.research || "";

  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task) throw error(404, "Task not found");
  if (task.parentId)
    throw error(
      400,
      "Cannot expand a subtask - maximum nesting depth is 2 levels",
    );

  if (!force) {
    const existing = db
      .select()
      .from(tasks)
      .where(eq(tasks.parentId, taskId))
      .all();
    if (existing.length > 0) {
      return json({
        message: "Task already has subtasks. Use --force to regenerate.",
        subtaskCount: existing.length,
      });
    }
  } else {
    const existing = db
      .select()
      .from(tasks)
      .where(eq(tasks.parentId, taskId))
      .all();
    for (const sub of existing) {
      db.delete(tasks).where(eq(tasks.id, sub.id)).run();
    }
  }

    const prompt = buildTaskExpansionPrompt(
      task.title,
      task.description ?? '',
      task.details ?? '',
      numSubtasks,
      research,
    );
  let result: string;
  try {
    result = await completeWithFallback(projectId, prompt);
  } catch (e: any) {
    throw error(500, `AI provider error: ${e.message}`);
  }

  const cleaned = result
    .replace(/```json\n?/g, "")
    .replace(/```\n?/g, "")
    .trim();
  let subtasksData: any[];
  try {
    subtasksData = JSON.parse(cleaned);
  } catch {
    throw error(500, "Failed to parse AI response");
  }

  const now = Math.floor(Date.now() / 1000);
  const created: any[] = [];

  for (const sub of subtasksData) {
    const maxNum =
      db
        .select({ maxNum: sql<number>`COALESCE(MAX(task_number), 0)` })
        .from(tasks)
        .where(and(eq(tasks.projectId, projectId), eq(tasks.tagId, task.tagId)))
        .get()?.maxNum ?? 0;

    const res = db
      .insert(tasks)
      .values({
        projectId,
        tagId: task.tagId,
        taskNumber: maxNum + 1,
        title: (sub.title || "").trim(),
        description: (sub.description || "").trim(),
        status: "pending",
        priority: task.priority,
        details: (sub.details || "").trim(),
        testStrategy: (sub.testStrategy || "").trim(),
        metadata: "{}",
        order: sub.id || maxNum + 1,
        parentId: taskId,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    created.push({ id: Number(res.lastInsertRowid), ...sub });
    afterExpand(Number(res.lastInsertRowid), taskId);
  }

  return json({
    subtasks: created,
    count: created.length,
    parentTaskId: taskId,
  });
};
