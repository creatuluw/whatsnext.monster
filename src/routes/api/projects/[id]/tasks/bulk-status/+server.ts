import { db } from '$lib/server/db';
import { tasks, dependencies } from '$lib/server/db/schema';
import { eq, sql } from 'drizzle-orm';
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { topologicalSort } from '$lib/server/utils/graph';
import { afterBulkStatusChange } from '$lib/server/sync/hooks';

export const PATCH: RequestHandler = async ({ params, request }) => {
	const projectId = Number(params.id);
	const body = await request.json();
	const { taskIds, status } = body;

	if (!taskIds || !Array.isArray(taskIds) || !status) {
		throw error(400, 'taskIds array and status are required');
	}

	const validStatuses = ['pending', 'in-progress', 'review', 'done', 'deferred', 'cancelled'];
	if (!validStatuses.includes(status)) {
		throw error(400, `Invalid status: ${status}`);
	}

	const allDeps = db.select().from(dependencies)
		.where(sql`${dependencies.taskId} IN (SELECT id FROM tasks WHERE project_id = ${projectId})`)
		.all();

	const sortedIds = topologicalSort(
		allDeps.filter((d) => taskIds.includes(d.taskId) && taskIds.includes(d.dependsOnTaskId)),
		taskIds
	);

	const now = Math.floor(Date.now() / 1000);
	for (const taskId of sortedIds) {
		db.update(tasks).set({ status, updatedAt: now })
			.where(eq(tasks.id, taskId)).run();

		if (status === 'done') {
			const subtasks = db.select().from(tasks).where(eq(tasks.parentId, taskId)).all();
			for (const sub of subtasks) {
				db.update(tasks).set({ status: 'done', updatedAt: now })
					.where(eq(tasks.id, sub.id)).run();
			}
		}
	}

	afterBulkStatusChange(projectId, sortedIds);

	return json({ success: true, updatedCount: sortedIds.length });
};
