import { db } from '$lib/server/db';
import { tasks, projects, dependencies, tags } from '$lib/server/db/schema';
import { eq, sql, and } from 'drizzle-orm';
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { exportTasksJSON, exportTasksMarkdown } from '$lib/server/utils/export';

export const GET: RequestHandler = async ({ params, url }) => {
	const projectId = Number(params.id);
	const format = url.searchParams.get('format') || 'json';
	const status = url.searchParams.get('status');
	const priority = url.searchParams.get('priority');
	const tagId = url.searchParams.get('tagId') ? Number(url.searchParams.get('tagId')) : null;

	const project = db.select().from(projects).where(eq(projects.id, projectId)).get();
	if (!project) throw error(404, 'Project not found');

	const conditions = [eq(tasks.projectId, projectId)];
	if (status) conditions.push(eq(tasks.status, status as any));
	if (priority) conditions.push(eq(tasks.priority, priority as any));
	if (tagId) conditions.push(eq(tasks.tagId, tagId));

	const allTasks = db.select().from(tasks).where(and(...conditions)).all();
	const allDeps = db.select().from(dependencies)
		.where(sql`${dependencies.taskId} IN (${allTasks.map(t => t.id).join(',') || '0'})`)
		.all();

	const tasksWithMeta = allTasks.map(t => ({
		...t,
		subtasks: allTasks.filter(s => s.parentId === t.id),
		dependencies: allDeps.filter(d => d.taskId === t.id).map(d => d.dependsOnTaskId),
		dependents: allDeps.filter(d => d.dependsOnTaskId === t.id).map(d => d.taskId)
	}));

	if (format === 'markdown') {
		const md = exportTasksMarkdown(tasksWithMeta as any, project.name);
		return new Response(md, {
			headers: { 'Content-Type': 'text/markdown', 'Content-Disposition': `attachment; filename="${project.name}.md"` }
		});
	}

	const jsonData = exportTasksJSON(tasksWithMeta as any, project.name);
	return new Response(jsonData, {
		headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="${project.name}.json"` }
	});
};
