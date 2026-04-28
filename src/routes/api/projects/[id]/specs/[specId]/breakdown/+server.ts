import { db } from "$lib/server/db";
import {
  specs,
  tasks,
  tags,
  dependencies as depsTable,
} from "$lib/server/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { completeWithFallback } from "$lib/server/ai/factory";
import { writeTaskMarkdown } from "$lib/server/utils/spec-writer";

export const POST: RequestHandler = async ({ params, request }) => {
  const projectId = Number(params.id);
  const specId = Number(params.specId);
  const body = (await request.json()) as { numTasks?: number };

  const spec = db
    .select()
    .from(specs)
    .where(and(eq(specs.id, specId), eq(specs.projectId, projectId)))
    .get();
  if (!spec) throw error(404, "Spec not found");

  const numTasks = body.numTasks || 10;

  const prompt = `You are an expert project manager and software architect. Break down the following ${spec.type === "prd" ? "Product Requirements Document" : "Feature specification"} into a structured, ordered task list with dependency analysis.

Title: ${spec.title}
Description: ${spec.description}
Content:
---
${spec.content}
---

Generate exactly ${numTasks} tasks. For each task provide:
- id: sequential integer starting from 1
- title: concise task title (max 100 chars)
- description: what needs to be done
- status: always "pending"
- priority: "high", "medium", or "low"
- details: implementation details and considerations
- testStrategy: how to verify this task is complete
- dependencies: array of task IDs this depends on (can be empty)

CRITICAL: Order tasks by dependency - tasks with no dependencies first, then tasks that depend on those, etc. Analyze the logical dependencies carefully. Return ONLY a valid JSON array. No markdown, no explanation, just the JSON array.`;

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
  let parsedTasks: any[];
  try {
    parsedTasks = JSON.parse(cleaned);
  } catch {
    throw error(500, "Failed to parse AI response as JSON. Please try again.");
  }

  const defaultTag = db
    .select()
    .from(tags)
    .where(sql`${tags.projectId} = ${projectId} AND ${tags.isDefault} = 1`)
    .get();
  const tagId =
    defaultTag?.id ||
    db
      .select({ id: tags.id })
      .from(tags)
      .where(eq(tags.projectId, projectId))
      .get()?.id;
  if (!tagId) throw error(400, "No tag found for project");

  const now = Math.floor(Date.now() / 1000);
  const createdTasks: {
    id: number;
    taskNumber: number;
    origId: number;
    dependencies?: number[];
  }[] = [];

  for (const t of parsedTasks) {
    const maxNum =
      db
        .select({ maxNum: sql<number>`COALESCE(MAX(task_number), 0)` })
        .from(tasks)
        .where(and(eq(tasks.projectId, projectId), eq(tasks.tagId, tagId)))
        .get()?.maxNum ?? 0;
    const taskNumber = maxNum + 1;

    const res = db
      .insert(tasks)
      .values({
        projectId,
        tagId,
        taskNumber,
        title: (t.title || "").trim().slice(0, 200),
        description: (t.description || "").trim(),
        status: "pending",
        priority: t.priority || "medium",
        details: (t.details || "").trim(),
        testStrategy: (t.testStrategy || "").trim(),
        metadata: "{}",
        order: t.id || taskNumber,
        specId,
        isBacklog: true,
        parentId: null,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    createdTasks.push({
      id: Number(res.lastInsertRowid),
      taskNumber,
      origId: t.id,
      dependencies: t.dependencies,
    });
  }

  for (const t of createdTasks) {
    if (t.dependencies && Array.isArray(t.dependencies)) {
      for (const depOrigId of t.dependencies) {
        const depRecord = createdTasks.find((ct) => ct.origId === depOrigId);
        if (!depRecord) continue;
        db.insert(depsTable)
          .values({ taskId: t.id, dependsOnTaskId: depRecord.id })
          .run();
      }
    }
  }

  for (const t of createdTasks) {
    writeTaskMarkdown(t.id);
  }

  db.update(specs)
    .set({ status: "broken-down", updatedAt: now })
    .where(eq(specs.id, specId))
    .run();

  return json({ tasks: createdTasks, count: createdTasks.length });
};
