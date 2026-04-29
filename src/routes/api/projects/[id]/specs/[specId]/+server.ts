import { db } from "$lib/server/db";
import { specs } from "$lib/server/db/schema";
import { eq, and } from "drizzle-orm";
import { json, error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { afterSpecUpdate, afterSpecDelete } from "$lib/server/sync/hooks";

export const GET: RequestHandler = async ({ params }) => {
  const specId = Number(params.specId);
  const projectId = Number(params.id);

  const spec = db
    .select()
    .from(specs)
    .where(and(eq(specs.id, specId), eq(specs.projectId, projectId)))
    .get();

  if (!spec) throw error(404, "Spec not found");
  return json(spec);
};

export const PATCH: RequestHandler = async ({ params, request }) => {
  const specId = Number(params.specId);
  const projectId = Number(params.id);
  const body = await request.json();

  const spec = db
    .select()
    .from(specs)
    .where(and(eq(specs.id, specId), eq(specs.projectId, projectId)))
    .get();
  if (!spec) throw error(404, "Spec not found");

  const now = Math.floor(Date.now() / 1000);
  const updates: Record<string, any> = { updatedAt: now };

  if (body.title !== undefined) updates.title = body.title.trim();
  if (body.description !== undefined)
    updates.description = body.description.trim();
  if (body.content !== undefined) updates.content = body.content.trim();
  if (body.status !== undefined) updates.status = body.status;
  if (body.type !== undefined) updates.type = body.type;
  if (body.parentId !== undefined)
    updates.parentId = body.parentId ? Number(body.parentId) : null;

  db.update(specs).set(updates).where(eq(specs.id, specId)).run();
  const updated = db.select().from(specs).where(eq(specs.id, specId)).get();

  afterSpecUpdate(specId);

  return json(updated);
};

export const DELETE: RequestHandler = async ({ params }) => {
  const specId = Number(params.specId);
  const projectId = Number(params.id);

  const spec = db
    .select()
    .from(specs)
    .where(and(eq(specs.id, specId), eq(specs.projectId, projectId)))
    .get();
  if (!spec) throw error(404, "Spec not found");

  afterSpecDelete(specId);

  db.delete(specs).where(eq(specs.id, specId)).run();
  return json({ success: true });
};
