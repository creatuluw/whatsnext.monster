import { db } from '$lib/server/db';
import { tasks, dependencies } from '$lib/server/db/schema';
import { eq, sql, and } from 'drizzle-orm';
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params, url }) => {
	const projectId = Number(params.id);
	const tagId = url.searchParams.get('tagId') ? Number(url.searchParams.get('tagId')) : null;

	const conditions = [eq(tasks.projectId, projectId)];
	if (tagId) conditions.push(eq(tasks.tagId, tagId));

	const candidates = db.select().from(tasks)
		.where(and(...conditions, sql`${tasks.status} IN ('pending', 'in-progress')`, sql`${tasks.parentId} IS NULL`))
		.all();

	if (candidates.length === 0) {
		return json({ task: null, reason: 'All tasks are done or blocked' });
	}

	const allDeps = db.select().from(dependencies)
		.where(sql`${dependencies.taskId} IN (SELECT id FROM tasks WHERE project_id = ${projectId})`)
		.all();

	const taskStatuses = new Map(
		db.select({ id: tasks.id, status: tasks.status }).from(tasks)
			.where(eq(tasks.projectId, projectId)).all().map(t => [t.id, t.status])
	);

	const readyTasks = candidates.filter(t => {
		const deps = allDeps.filter(d => d.taskId === t.id);
		return deps.every(d => {
			const status = taskStatuses.get(d.dependsOnTaskId);
			return status === 'done' || status === 'cancelled';
		});
	});

	if (readyTasks.length === 0) {
		const blocked = candidates.map(t => {
			const deps = allDeps.filter(d => d.taskId === t.id);
			const incomplete = deps.filter(d => {
				const s = taskStatuses.get(d.dependsOnTaskId);
				return s !== 'done' && s !== 'cancelled';
			});
			return { taskId: t.id, title: t.title, blockedBy: incomplete.map(d => d.dependsOnTaskId) };
		});
		return json({ task: null, reason: 'All tasks are blocked', blockedTasks: blocked });
	}

	const priorityOrder: Record<string, number> = { high: 0, medium: 1, low: 2 };
	readyTasks.sort((a, b) => {
		const pa = priorityOrder[a.priority] ?? 1;
		const pb = priorityOrder[b.priority] ?? 1;
		if (pa !== pb) return pa - pb;

		const da = allDeps.filter(d => d.dependsOnTaskId === a.id).length;
		const db2 = allDeps.filter(d => d.dependsOnTaskId === b.id).length;
		if (da !== db2) return db2 - da;

		return a.id - b.id;
	});

	const next = readyTasks[0];
	const taskDeps = allDeps.filter(d => d.taskId === next.id).map(d => d.dependsOnTaskId);
	const taskDependents = allDeps.filter(d => d.dependsOnTaskId === next.id).map(d => d.taskId);
	const subtasks = db.select().from(tasks).where(eq(tasks.parentId, next.id)).all();

	return json({
		task: { ...next, subtasks, dependencies: taskDeps, dependents: taskDependents },
		blockedTasks: readyTasks.slice(1).map(t => ({ taskId: t.id, title: t.title }))
	});
};
