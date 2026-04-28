import { db } from '$lib/server/db';
import { researchResults } from '$lib/server/db/schema';
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { completeWithFallback, getProviderForProject } from '$lib/server/ai/factory';
import { buildResearchPrompt } from '$lib/server/ai/prompts';

export const GET: RequestHandler = async ({ url }) => {
	const results = db.select().from(researchResults).all();
	return json(results);
};

export const POST: RequestHandler = async ({ request }) => {
	const body = await request.json();
	const query = (body.query || '').trim();
	if (!query) throw error(400, 'Query is required');

	const projectId = body.projectId ? Number(body.projectId) : null;
	const taskContext = body.taskContext || '';

	const prompt = buildResearchPrompt(query, taskContext);

	let provider = await getProviderForProject(projectId, 'research');
	if (!provider) provider = await getProviderForProject(projectId, 'main');
	if (!provider) throw error(400, 'No AI provider configured');

	let result: string;
	try {
		const completion = await provider.complete({ prompt });
		result = completion.text;
	} catch (e: any) {
		throw error(500, `Research failed: ${e.message}`);
	}

	db.insert(researchResults).values({
		taskId: body.taskId ? Number(body.taskId) : null,
		query,
		results: result,
		provider: provider.name,
		createdAt: Math.floor(Date.now() / 1000)
	}).run();

	return json({ query, results: result, provider: provider.name });
};
