import { db } from "$lib/server/db";
import { projects, tasks, tags } from "$lib/server/db/schema";
import { validateProjectName } from "$lib/server/utils/validation";
import { eq, sql } from "drizzle-orm";
import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

export const GET: RequestHandler = async () => {
  const allProjects = db.select().from(projects).all();

  const projectsWithStats = allProjects.map((p) => {
    const taskCount =
      db
        .select({ count: sql<number>`count(*)` })
        .from(tasks)
        .where(eq(tasks.projectId, p.id))
        .get()?.count ?? 0;

    const doneCount =
      db
        .select({ count: sql<number>`count(*)` })
        .from(tasks)
        .where(
          sql`${tasks.projectId} = ${p.id} AND (${tasks.status} = 'done' OR ${tasks.status} = 'cancelled')`,
        )
        .get()?.count ?? 0;

    const progress =
      taskCount > 0 ? Math.round((doneCount / taskCount) * 100) : 0;

    return { ...p, taskCount, progress };
  });

  return json(projectsWithStats);
};

export const POST: RequestHandler = async ({ request }) => {
  const body = await request.json();
  const name = validateProjectName(body.name);
  const description = (body.description || "").trim();
  const prdText = (body.prdText || "").trim();
  const folderPath = (body.folderPath || "").trim();

  const now = Math.floor(Date.now() / 1000);
  const result = db
    .insert(projects)
    .values({
      name,
      description,
      prdText,
      folderPath,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const projectId = Number(result.lastInsertRowid);

  const specsDir = join(
    folderPath || process.cwd(),
    ".whatsnext.monster",
    "specs",
  );
  mkdirSync(specsDir, { recursive: true });

  db.insert(tags)
    .values({
      projectId,
      name: "main",
      isDefault: true,
    })
    .run();

  const project = db
    .select()
    .from(projects)
    .where(eq(projects.id, projectId))
    .get();
  return json({ ...project, taskCount: 0, progress: 0 }, { status: 201 });
};
