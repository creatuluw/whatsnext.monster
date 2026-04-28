import { db } from '$lib/server/db';
import { tasks, tags, projects, dependencies as depsTable } from '$lib/server/db/schema';
import { eq, sql, and } from 'drizzle-orm';
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { completeWithFallback } from '$lib/server/ai/factory';
import { buildPRDParsingPrompt } from '$lib/server/ai/prompts';
import { validatePRD } from '$lib/server/utils/validation';

export const POST: RequestHandler = async ({ params, request }) => {
	const projectId = Number(params.id);
	const body = await request.json();

	let prdText: string = body.prdText || body.text || body.file || '';
	prdText = validatePRD(prdText);
	const numTasks = body.numTasks || 10;

	const prompt = buildPRDParsingPrompt(prdText, numTasks);
	let result: string;

	try {
		result = await completeWithFallback(projectId, prompt);
	} catch (e: any) {
		throw error(500, `AI provider error: ${e.message}`);
	}

	const cleaned = result.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
	let parsedTasks: any[];
	try {
		parsedTasks = JSON.parse(cleaned);
	} catch {
		throw error(500, 'Failed to parse AI response as JSON. Please try again.');
	}

	const defaultTag = db.select().from(tags)
		.where(sql`${tags.projectId} = ${projectId} AND ${tags.isDefault} = 1`)
		.get();
	const tagId = defaultTag?.id || db.select({ id: tags.id }).from(tags).where(eq(tags.projectId, projectId)).get()?.id;
	if (!tagId) throw error(400, 'No tag found for project');

	const now = Math.floor(Date.now() / 1000);
	const createdTasks: { id: number; taskNumber: number; origId: number; dependencies?: number[] }[] = [];

	for (const t of parsedTasks) {
		const maxNum = db.select({ maxNum: sql<number>`COALESCE(MAX(task_number), 0)` })
			.from(tasks).where(and(eq(tasks.projectId, projectId), eq(tasks.tagId, tagId)))
			.get()?.maxNum ?? 0;
		const taskNumber = maxNum + 1;

		const res = db.insert(tasks).values({
			projectId, tagId, taskNumber,
			title: (t.title || '').trim().slice(0, 200),
			description: (t.description || '').trim(),
			status: 'pending', priority: t.priority || 'medium',
			details: (t.details || '').trim(),
			testStrategy: (t.testStrategy || '').trim(),
			metadata: '{}', order: t.id || taskNumber,
			parentId: null, createdAt: now, updatedAt: now
		}).run();

		createdTasks.push({ id: Number(res.lastInsertRowid), taskNumber, origId: t.id, dependencies: t.dependencies });
	}

	for (const t of createdTasks) {
		if (t.dependencies && Array.isArray(t.dependencies)) {
			for (const depOrigId of t.dependencies) {
				const depRecord = createdTasks.find((ct) => ct.origId === depOrigId);
				if (!depRecord) continue;
				db.insert(depsTable).values({ taskId: t.id, dependsOnTaskId: depRecord.id }).run();
			}
		}
	}

	db.update(projects).set({ prdText, updatedAt: now }).where(eq(projects.id, projectId)).run();

	return json({ tasks: createdTasks.map((ct) => ({ ...ct, origId: undefined })), count: createdTasks.length });
};
