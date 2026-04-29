import { db } from "$lib/server/db";
import { tasks, dependencies, specs } from "$lib/server/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import {
  afterTaskCreate,
} from "$lib/server/sync/hooks";
import {
  ensureParentSpecForTask,
} from "$lib/server/utils/spec-writer";

export const GET: RequestHandler = async ({ params, url }) => {
  const projectId = Number(params.id);
  const status = url.searchParams.get("status");
  const priority = url.searchParams.get("priority");
  const tagId = url.searchParams.get("tagId");
  const backlog = url.searchParams.get("backlog");

  const conditions = [eq(tasks.projectId, projectId)];
  if (status) conditions.push(eq(tasks.status, status as any));
  if (priority) conditions.push(eq(tasks.priority, priority as any));
  if (tagId) conditions.push(eq(tasks.tagId, Number(tagId)));
  if (backlog === "true") conditions.push(eq(tasks.isBacklog, true));
  if (backlog === "false") conditions.push(eq(tasks.isBacklog, false));

  const allTasks = db
    .select()
    .from(tasks)
    .where(and(...conditions))
    .all();

  const allDeps = db
    .select()
    .from(dependencies)
    .where(
      sql`${dependencies.taskId} IN (SELECT id FROM tasks WHERE project_id = ${projectId})`,
    )
    .all();

  const taskMap = new Map(allTasks.map((t) => [t.id, t]));

  const allFeatureIds = allTasks
    .map((t) => t.featureId)
    .filter((id): id is number => id !== null);
  const featureMap = new Map<number, string>();
  if (allFeatureIds.length > 0) {
    const featureSpecs = db
      .select({ id: specs.id, title: specs.title })
      .from(specs)
      .where(sql`${specs.id} IN (${allFeatureIds.join(",")})`)
      .all();
    for (const f of featureSpecs) {
      featureMap.set(f.id, f.title);
    }
  }

  const tasksWithMeta = allTasks.map((t) => ({
    ...t,
    feature: t.featureId ? { id: t.featureId, title: featureMap.get(t.featureId) || "" } : null,
    subtasks: allTasks.filter((s) => s.parentId === t.id),
    dependencies: allDeps
      .filter((d) => d.taskId === t.id)
      .map((d) => d.dependsOnTaskId),
    dependents: allDeps
      .filter((d) => d.dependsOnTaskId === t.id)
      .map((d) => d.taskId),
  }));

  return json(tasksWithMeta);
};

export const POST: RequestHandler = async ({ params, request }) => {
  const projectId = Number(params.id);
  const body = (await request.json()) as Record<string, any>;

  if (!body.title || body.title.trim() === "") {
    throw error(400, "Title is required");
  }

  const tagId = body.tagId ? Number(body.tagId) : null;
  if (!tagId) throw error(400, "tagId is required");

  const specId = ensureParentSpecForTask(
    projectId,
    body.specId ? Number(body.specId) : null,
  );

  const maxNum =
    db
      .select({ maxNum: sql<number>`COALESCE(MAX(task_number), 0)` })
      .from(tasks)
      .where(and(eq(tasks.projectId, projectId), eq(tasks.tagId, tagId)))
      .get()?.maxNum ?? 0;

  const taskNumber = maxNum + 1;
  const now = Math.floor(Date.now() / 1000);

  const result = db
    .insert(tasks)
    .values({
      projectId,
      tagId,
      taskNumber,
      title: body.title.trim(),
      description: (body.description || "").trim(),
      status: "pending",
      priority: body.priority || "medium",
      details: (body.details || "").trim(),
      testStrategy: (body.testStrategy || "").trim(),
      metadata: body.metadata ? JSON.stringify(body.metadata) : "{}",
      order: body.order ?? taskNumber,
      specId,
      featureId: body.featureId ? Number(body.featureId) : null,
      isBacklog: body.isBacklog ?? false,
      parentId: body.parentId ? Number(body.parentId) : null,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const taskId = Number(result.lastInsertRowid);

  if (body.dependencies && Array.isArray(body.dependencies)) {
    for (const depId of body.dependencies) {
      db.insert(dependencies)
        .values({
          taskId,
          dependsOnTaskId: Number(depId),
        })
        .run();
    }
  }

  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();

  afterTaskCreate(taskId);

  return json(task, { status: 201 });
};
