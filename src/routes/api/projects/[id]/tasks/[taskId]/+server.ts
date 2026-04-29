import { db } from "$lib/server/db";
import { tasks, dependencies } from "$lib/server/db/schema";
import { eq } from "drizzle-orm";
import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { VALID_TRANSITIONS, type TaskStatus } from "$lib/types";
import {
  afterTaskUpdate,
  afterTaskDelete,
} from "$lib/server/sync/hooks";
import {
  ensureParentSpecForTask,
} from "$lib/server/utils/spec-writer";

export const GET: RequestHandler = async ({ params }) => {
  const taskId = Number(params.taskId);
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task) throw error(404, "Task not found");

  const subtasks = db
    .select()
    .from(tasks)
    .where(eq(tasks.parentId, taskId))
    .all();
  const deps = db
    .select()
    .from(dependencies)
    .where(eq(dependencies.taskId, taskId))
    .all();
  const dependents = db
    .select()
    .from(dependencies)
    .where(eq(dependencies.dependsOnTaskId, taskId))
    .all();

  return json({
    ...task,
    subtasks,
    dependencies: deps.map((d) => d.dependsOnTaskId),
    dependents: dependents.map((d) => d.taskId),
  });
};

export const PATCH: RequestHandler = async ({ params, request }) => {
  const taskId = Number(params.taskId);
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task) throw error(404, "Task not found");

  const body = await request.json();

  if (body.status && body.status !== task.status) {
    const currentStatus = task.status as TaskStatus;
    const newStatus = body.status as TaskStatus;
    const validTransitions = VALID_TRANSITIONS[currentStatus];
    if (!validTransitions.includes(newStatus)) {
      throw error(
        400,
        `Invalid status transition: ${currentStatus} → ${newStatus}`,
      );
    }

    if (newStatus === "done") {
      const subtasks = db
        .select()
        .from(tasks)
        .where(eq(tasks.parentId, taskId))
        .all();
      for (const sub of subtasks) {
        if (sub.status !== "done" && sub.status !== "cancelled") {
          db.update(tasks)
            .set({ status: "done", updatedAt: Math.floor(Date.now() / 1000) })
            .where(eq(tasks.id, sub.id))
            .run();
        }
      }
    }
  }

  if (body.metadata) {
    const metaStr =
      typeof body.metadata === "string"
        ? body.metadata
        : JSON.stringify(body.metadata);
    if (metaStr.length > 10 * 1024) {
      throw error(400, "Metadata must be less than 10KB");
    }
  }

  db.update(tasks)
    .set({
      ...(body.title !== undefined && { title: body.title.trim() }),
      ...(body.description !== undefined && {
        description: body.description.trim(),
      }),
      ...(body.status !== undefined && { status: body.status }),
      ...(body.priority !== undefined && { priority: body.priority }),
      ...(body.details !== undefined && { details: body.details }),
      ...(body.testStrategy !== undefined && {
        testStrategy: body.testStrategy,
      }),
      ...(body.metadata !== undefined && {
        metadata:
          typeof body.metadata === "string"
            ? body.metadata
            : JSON.stringify(body.metadata),
      }),
      ...(body.order !== undefined && { order: body.order }),
      ...(body.tagId !== undefined && { tagId: Number(body.tagId) }),
      ...(body.specId !== undefined && {
        specId: ensureParentSpecForTask(
          task.projectId,
          body.specId ? Number(body.specId) : null,
        ),
      }),
      ...(body.featureId !== undefined && {
        featureId: body.featureId ? Number(body.featureId) : null,
      }),
      updatedAt: Math.floor(Date.now() / 1000),
    })
    .where(eq(tasks.id, taskId))
    .run();

  const updated = db.select().from(tasks).where(eq(tasks.id, taskId)).get();

  afterTaskUpdate(taskId);

  return json(updated);
};

export const DELETE: RequestHandler = async ({ params }) => {
  const taskId = Number(params.taskId);
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task) throw error(404, "Task not found");

  afterTaskDelete(taskId, task.projectId);

  db.delete(dependencies).where(eq(dependencies.taskId, taskId)).run();
  db.delete(dependencies).where(eq(dependencies.dependsOnTaskId, taskId)).run();

  const subtasks = db
    .select()
    .from(tasks)
    .where(eq(tasks.parentId, taskId))
    .all();
  for (const sub of subtasks) {
    db.delete(tasks).where(eq(tasks.id, sub.id)).run();
  }

  db.delete(tasks).where(eq(tasks.id, taskId)).run();
  return json({ success: true });
};
