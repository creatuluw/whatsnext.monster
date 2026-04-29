import { db } from "$lib/server/db";
import { tasks } from "$lib/server/db/schema";
import { eq, and } from "drizzle-orm";
import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { afterBulkStatusChange } from "$lib/server/sync/hooks";

export const PATCH: RequestHandler = async ({ params, request }) => {
  const projectId = Number(params.id);
  const body = (await request.json()) as {
    taskIds?: number[];
    taskId?: number;
  };

  const taskIds = body.taskIds || (body.taskId ? [body.taskId] : []);
  if (!taskIds.length) throw error(400, "taskIds required");

  const now = Math.floor(Date.now() / 1000);
  const promoted: number[] = [];

  for (const tid of taskIds) {
    const task = db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, tid), eq(tasks.projectId, projectId)))
      .get();
    if (!task) continue;

    db.update(tasks)
      .set({ isBacklog: false, status: "pending", updatedAt: now })
      .where(eq(tasks.id, tid))
      .run();
    promoted.push(tid);
  }

  afterBulkStatusChange(projectId, promoted);

  return json({ promoted, count: promoted.length });
};
