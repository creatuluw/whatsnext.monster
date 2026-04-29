import { db } from '$lib/server/db';
import { tasks, complexityReports } from '$lib/server/db/schema';
import { eq, sql } from 'drizzle-orm';
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { completeWithFallback } from '$lib/server/ai/factory';
import { buildComplexityAnalysisPrompt } from '$lib/server/ai/prompts';

export const POST: RequestHandler = async ({ params, request }) => {
	const projectId = Number(params.id);
	const body = await request.json();
	const tagId = body.tagId ? Number(body.tagId) : null;

	let query = db.select().from(tasks).where(eq(tasks.projectId, projectId));
	const allTasks = tagId
		? db.select().from(tasks).where(and(eq(tasks.projectId, projectId), eq(tasks.tagId, tagId))).all()
		: db.select().from(tasks).where(eq(tasks.projectId, projectId)).all();

	const parentTasks = allTasks.filter(t => !t.parentId);
	if (parentTasks.length === 0) return json({ message: 'No tasks to analyze', results: [] });

	db.delete(complexityReports).where(
		sql`${complexityReports.taskId} IN (${parentTasks.map(t => t.id).join(',') || '0'})`
	).run();

	const results: any[] = [];
	for (const task of parentTasks) {
		const prompt = buildComplexityAnalysisPrompt(
			task.title,
			task.description ?? '',
			task.details ?? '',
			task.testStrategy ?? ''
		);
		try {
			const result = await completeWithFallback(projectId, prompt);
			const cleaned = result.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
			const parsed = JSON.parse(cleaned);

			const score = Math.max(1, Math.min(10, parsed.score || 5));
			db.insert(complexityReports).values({
				taskId: task.id, score,
				recommendedSubtasks: parsed.recommendedSubtasks || 0,
				expansionPrompt: (parsed.expansionPrompt || '').trim(),
				analysis: (parsed.justification || '').trim(),
				createdAt: Math.floor(Date.now() / 1000)
			}).run();

			results.push({ taskId: task.id, taskTitle: task.title, score, ...parsed });
		} catch (e: any) {
			results.push({ taskId: task.id, taskTitle: task.title, error: e.message });
		}
	}

	return json({ results, count: results.length });
};

import { and } from 'drizzle-orm';
