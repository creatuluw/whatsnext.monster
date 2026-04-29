import { db } from '$lib/server/db';
import { dependencies, tasks } from '$lib/server/db/schema';
import { eq, sql } from 'drizzle-orm';
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { detectAnyCycle } from '$lib/server/utils/graph';
import { afterDependencyChange } from '$lib/server/sync/hooks';

export const GET: RequestHandler = async ({ params, url }) => {
	const projectId = Number(params.id);
	const action = url.searchParams.get('action');

	const allDeps = db.select().from(dependencies)
		.where(sql`${dependencies.taskId} IN (SELECT id FROM tasks WHERE project_id = ${projectId})`)
		.all();

	if (action === 'validate') {
		const issues: string[] = [];
		const taskIds = db.select({ id: tasks.id }).from(tasks)
			.where(eq(tasks.projectId, projectId)).all().map((t) => t.id);
		const taskIdSet = new Set(taskIds);

		for (const dep of allDeps) {
			if (!taskIdSet.has(dep.dependsOnTaskId)) {
				issues.push(`Task ${dep.taskId} depends on deleted task ${dep.dependsOnTaskId}`);
			}
		}

		const cycle = detectAnyCycle(allDeps);
		if (cycle) {
			issues.push(`Circular dependency detected: ${cycle.join(' → ')}`);
		}

		return json({ valid: issues.length === 0, issues });
	}

	if (action === 'fix') {
		const taskIds = db.select({ id: tasks.id }).from(tasks)
			.where(eq(tasks.projectId, projectId)).all().map((t) => t.id);
		const taskIdSet = new Set(taskIds);

		let removed = 0;
		for (const dep of allDeps) {
			if (!taskIdSet.has(dep.dependsOnTaskId) || !taskIdSet.has(dep.taskId)) {
				db.delete(dependencies).where(
					sql`${dependencies.taskId} = ${dep.taskId} AND ${dependencies.dependsOnTaskId} = ${dep.dependsOnTaskId}`
				).run();
				removed++;
			}
		}

		return json({ fixed: true, removed });
	}

	return json(allDeps);
};

export const POST: RequestHandler = async ({ params, request }) => {
	const projectId = Number(params.id);
	const body = await request.json();
	const taskId = Number(body.taskId);
	const dependsOnTaskId = Number(body.dependsOnTaskId);

	if (taskId === dependsOnTaskId) {
		throw error(400, 'Self-dependency is not allowed');
	}

	const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
	const depTask = db.select().from(tasks).where(eq(tasks.id, dependsOnTaskId)).get();
	if (!task || !depTask) throw error(404, 'Task not found');
	if (task.projectId !== projectId || depTask.projectId !== projectId) {
		throw error(400, 'Both tasks must belong to the same project');
	}

	const existing = db.select().from(dependencies)
		.where(sql`${dependencies.taskId} = ${taskId} AND ${dependencies.dependsOnTaskId} = ${dependsOnTaskId}`)
		.get();
	if (existing) throw error(400, 'Dependency already exists');

	const allDeps = db.select().from(dependencies)
		.where(sql`${dependencies.taskId} IN (SELECT id FROM tasks WHERE project_id = ${projectId})`)
		.all();
	allDeps.push({ taskId, dependsOnTaskId });

	const cycle = detectAnyCycle(allDeps);
	if (cycle) throw error(400, 'Adding this dependency would create a cycle');

	db.insert(dependencies).values({ taskId, dependsOnTaskId }).run();

	afterDependencyChange(projectId);

	return json({ taskId, dependsOnTaskId }, { status: 201 });
};

export const DELETE: RequestHandler = async ({ params, request }) => {
	const projectId = Number(params.id);
	const body = await request.json();
	const taskId = Number(body.taskId);
	const dependsOnTaskId = Number(body.dependsOnTaskId);

	db.delete(dependencies).where(
		sql`${dependencies.taskId} = ${taskId} AND ${dependencies.dependsOnTaskId} = ${dependsOnTaskId}`
	).run();

	afterDependencyChange(projectId);

	return json({ success: true });
};
