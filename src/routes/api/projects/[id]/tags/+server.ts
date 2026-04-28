import { db } from '$lib/server/db';
import { tags, tasks } from '$lib/server/db/schema';
import { eq, and, sql } from 'drizzle-orm';
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const projectId = Number(params.id);
	const allTags = db.select().from(tags).where(eq(tags.projectId, projectId)).all();

	const tagsWithStats = allTags.map((t) => {
		const taskCount = db.select({ count: sql<number>`count(*)` })
			.from(tasks).where(eq(tasks.tagId, t.id)).get()?.count ?? 0;
		const doneCount = db.select({ count: sql<number>`count(*)` })
			.from(tasks).where(sql`${tasks.tagId} = ${t.id} AND (${tasks.status} = 'done' OR ${tasks.status} = 'cancelled')`)
			.get()?.count ?? 0;
		const progress = taskCount > 0 ? Math.round((doneCount / taskCount) * 100) : 0;

		return { ...t, taskCount, progress };
	});

	return json(tagsWithStats);
};

export const POST: RequestHandler = async ({ params, request }) => {
	const projectId = Number(params.id);
	const body = await request.json();
	const name = (body.name || '').trim();
	if (!name) throw error(400, 'Tag name is required');

	const result = db.insert(tags).values({
		projectId,
		name,
		isDefault: false
	}).run();

	const tagId = Number(result.lastInsertRowid);
	const tag = db.select().from(tags).where(eq(tags.id, tagId)).get();
	return json(tag, { status: 201 });
};
