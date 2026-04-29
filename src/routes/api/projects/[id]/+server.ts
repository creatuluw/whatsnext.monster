import { db } from "$lib/server/db";
import {
  projects,
  tasks,
  tags,
  dependencies,
  complexityReports,
  researchResults,
  aiProviderConfig,
} from "$lib/server/db/schema";
import { eq, sql } from "drizzle-orm";
import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { afterProjectUpdate, afterProjectDelete } from "$lib/server/sync/hooks";

export const GET: RequestHandler = async ({ params }) => {
  const id = Number(params.id);
  const project = db.select().from(projects).where(eq(projects.id, id)).get();
  if (!project) throw error(404, "Project not found");

  const taskCount =
    db
      .select({ count: sql<number>`count(*)` })
      .from(tasks)
      .where(eq(tasks.projectId, id))
      .get()?.count ?? 0;
  const doneCount =
    db
      .select({ count: sql<number>`count(*)` })
      .from(tasks)
      .where(
        sql`${tasks.projectId} = ${id} AND (${tasks.status} = 'done' OR ${tasks.status} = 'cancelled')`,
      )
      .get()?.count ?? 0;
  const progress =
    taskCount > 0 ? Math.round((doneCount / taskCount) * 100) : 0;

  const projectTags = db
    .select()
    .from(tags)
    .where(eq(tags.projectId, id))
    .all();

  return json({ ...project, taskCount, progress, tags: projectTags });
};

export const PATCH: RequestHandler = async ({ params, request }) => {
  const id = Number(params.id);
  const body = await request.json();
  const project = db.select().from(projects).where(eq(projects.id, id)).get();
  if (!project) throw error(404, "Project not found");

  db.update(projects)
    .set({
      ...(body.name !== undefined && { name: body.name.trim() }),
      ...(body.description !== undefined && {
        description: body.description.trim(),
      }),
      ...(body.prdText !== undefined && { prdText: body.prdText.trim() }),
      ...(body.folderPath !== undefined && {
        folderPath: body.folderPath.trim(),
      }),
      updatedAt: Math.floor(Date.now() / 1000),
    })
    .where(eq(projects.id, id))
    .run();

  const updated = db.select().from(projects).where(eq(projects.id, id)).get();

  afterProjectUpdate(id);

  return json(updated);
};

export const DELETE: RequestHandler = async ({ params }) => {
  const id = Number(params.id);
  const project = db.select().from(projects).where(eq(projects.id, id)).get();
  if (!project) throw error(404, "Project not found");

  db.delete(complexityReports)
    .where(
      sql`${complexityReports.taskId} IN (SELECT id FROM tasks WHERE project_id = ${id})`,
    )
    .run();
  db.delete(researchResults)
    .where(eq(researchResults.taskId, sql`NULL`))
    .run();
  db.delete(aiProviderConfig).where(eq(aiProviderConfig.projectId, id)).run();
  db.delete(tasks).where(eq(tasks.projectId, id)).run();
  db.delete(tags).where(eq(tags.projectId, id)).run();
  db.delete(projects).where(eq(projects.id, id)).run();

  afterProjectDelete(id);

  return json({ success: true });
};
