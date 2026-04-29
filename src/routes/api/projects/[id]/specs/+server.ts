import { db } from "$lib/server/db";
import { specs } from "$lib/server/db/schema";
import { eq, and } from "drizzle-orm";
import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import {
  afterSpecCreate,
} from "$lib/server/sync/hooks";
import {
  ensureParentSpecForFeature,
} from "$lib/server/utils/spec-writer";

export const GET: RequestHandler = async ({ params, url }) => {
  const projectId = Number(params.id);
  const type = url.searchParams.get("type");

  const conditions = [eq(specs.projectId, projectId)];
  if (type) conditions.push(eq(specs.type, type as any));

  const allSpecs = db
    .select()
    .from(specs)
    .where(and(...conditions))
    .all();
  return json(allSpecs);
};

export const POST: RequestHandler = async ({ params, request }) => {
  const projectId = Number(params.id);
  const body = (await request.json()) as Record<string, any>;

  if (!body.title || body.title.trim() === "") {
    throw error(400, "Title is required");
  }

  const type = body.type || "prd";
  let parentId: number | null = body.parentId ? Number(body.parentId) : null;

  if (type === "feature" && !parentId) {
    parentId = ensureParentSpecForFeature(projectId, null);
  }

  const now = Math.floor(Date.now() / 1000);

  const result = db
    .insert(specs)
    .values({
      projectId,
      parentId,
      type,
      title: body.title.trim(),
      description: (body.description || "").trim(),
      content: (body.content || "").trim(),
      status: "draft",
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const specId = Number(result.lastInsertRowid);
  const spec = db.select().from(specs).where(eq(specs.id, specId)).get();

  afterSpecCreate(specId);

  return json(spec, { status: 201 });
};
