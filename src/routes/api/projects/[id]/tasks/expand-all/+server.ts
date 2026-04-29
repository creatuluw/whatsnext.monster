import { db } from "$lib/server/db";
import { tasks, complexityReports } from "$lib/server/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { completeWithFallback } from "$lib/server/ai/factory";
import { buildTaskExpansionPrompt } from "$lib/server/ai/prompts";
import { afterExpand } from "$lib/server/sync/hooks";

export const POST: RequestHandler = async ({ params, request }) => {
  const projectId = Number(params.id);
  const body = await request.json();
  const threshold = body.threshold || 7;
  const force = body.force || false;

  const reports = db
    .select()
    .from(complexityReports)
    .where(
      sql`${complexityReports.taskId} IN (SELECT id FROM tasks WHERE project_id = ${projectId})`,
    )
    .all();

  const highTasks = reports.filter((r) => r.score >= threshold);

  if (highTasks.length === 0) {
    return json({
      message: "No tasks above complexity threshold",
      expanded: 0,
    });
  }

  let expanded = 0;
  for (const report of highTasks) {
    const task = db
      .select()
      .from(tasks)
      .where(eq(tasks.id, report.taskId))
      .get();
    if (!task) continue;

    if (!force) {
      const existing = db
        .select()
        .from(tasks)
        .where(eq(tasks.parentId, task.id))
        .all();
      if (existing.length > 0) continue;
    } else {
      const existing = db
        .select()
        .from(tasks)
        .where(eq(tasks.parentId, task.id))
        .all();
      for (const sub of existing) {
        db.delete(tasks).where(eq(tasks.id, sub.id)).run();
      }
    }

      const prompt = buildTaskExpansionPrompt(
        task.title,
        task.description ?? '',
        task.details ?? '',
        report.recommendedSubtasks || 3,
      );

    try {
      const result = await completeWithFallback(projectId, prompt);
      const cleaned = result
        .replace(/```json\n?/g, "")
        .replace(/```\n?/g, "")
        .trim();
      const subtasksData = JSON.parse(cleaned);

      for (const sub of subtasksData) {
        const maxNum =
          db
            .select({ maxNum: sql<number>`COALESCE(MAX(task_number), 0)` })
            .from(tasks)
            .where(
              and(eq(tasks.projectId, projectId), eq(tasks.tagId, task.tagId)),
            )
            .get()?.maxNum ?? 0;

        const now = Math.floor(Date.now() / 1000);
        const insResult = db
          .insert(tasks)
          .values({
            projectId,
            tagId: task.tagId,
            taskNumber: maxNum + 1,
            title: sub.title?.trim() || `Subtask ${sub.id}`,
            description: (sub.description || "").trim(),
            status: "pending",
            priority: task.priority,
            details: (sub.details || "").trim(),
            testStrategy: (sub.testStrategy || "").trim(),
            metadata: "{}",
            order: sub.id || maxNum + 1,
            parentId: task.id,
            createdAt: now,
            updatedAt: now,
          })
          .run();
        afterExpand(Number(insResult.lastInsertRowid), task.id);
      }
      expanded++;
    } catch (e: any) {
      console.error(`Failed to expand task ${task.id}:`, e.message);
    }
  }

  return json({ expanded, total: highTasks.length });
};
