import { db } from '$lib/server/db';
import { tags, tasks, dependencies } from '$lib/server/db/schema';
import { eq, sql } from 'drizzle-orm';
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const tagId = Number(params.tagId);
	const tag = db.select().from(tags).where(eq(tags.id, tagId)).get();
	if (!tag) throw error(404, 'Tag not found');
	return json(tag);
};

export const PATCH: RequestHandler = async ({ params, request }) => {
	const tagId = Number(params.tagId);
	const body = await request.json();
	const tag = db.select().from(tags).where(eq(tags.id, tagId)).get();
	if (!tag) throw error(404, 'Tag not found');

	if (body.name) {
		db.update(tags).set({ name: body.name.trim() }).where(eq(tags.id, tagId)).run();
	}
	const updated = db.select().from(tags).where(eq(tags.id, tagId)).get();
	return json(updated);
};

export const DELETE: RequestHandler = async ({ params }) => {
	const tagId = Number(params.tagId);
	const tag = db.select().from(tags).where(eq(tags.id, tagId)).get();
	if (!tag) throw error(404, 'Tag not found');
	if (tag.isDefault) throw error(400, 'Cannot delete the default tag');

	const projectTags = db.select().from(tags).where(eq(tags.projectId, tag.projectId)).all();
	if (projectTags.length <= 1) throw error(400, 'Cannot delete the last tag');

	db.delete(tasks).where(eq(tasks.tagId, tagId)).run();
	db.delete(tags).where(eq(tags.id, tagId)).run();

	return json({ success: true });
};
