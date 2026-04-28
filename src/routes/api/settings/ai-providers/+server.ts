import { db } from '$lib/server/db';
import { aiProviderConfig } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createProvider, getAvailableProviders } from '$lib/server/ai/factory';
import { isOpenCodeAvailable } from '$lib/server/ai/providers/opencode';

export const GET: RequestHandler = async () => {
	const configs = db.select().from(aiProviderConfig).all();
	const masked = configs.map(c => ({
		...c,
		apiKey: c.apiKey ? c.apiKey.slice(0, 4) + '...' + c.apiKey.slice(-4) : ''
	}));

	let opencodeStatus: { available: boolean; model?: string; version?: string; error?: string } | null = null;
	try {
		opencodeStatus = await isOpenCodeAvailable();
	} catch {
		opencodeStatus = { available: false, error: 'Cannot connect' };
	}

	return json({
		providers: masked,
		available: getAvailableProviders(),
		opencode: opencodeStatus
	});
};

export const PUT: RequestHandler = async ({ request }) => {
	const body = await request.json();
	const { provider, apiKey, model, role, projectId } = body;

	if (!provider || !role) {
		throw error(400, 'provider and role are required');
	}

	if (provider === 'opencode') {
		const status = await isOpenCodeAvailable();
		if (!status.available) {
			throw error(400, `OpenCode server not available: ${status.error || 'not running'}`);
		}

		const existing = db.select().from(aiProviderConfig)
			.where(eq(aiProviderConfig.role, role)).get();

		if (existing) {
			db.update(aiProviderConfig).set({ provider: 'opencode', apiKey: '', model: model || 'auto' })
				.where(eq(aiProviderConfig.id, existing.id)).run();
		} else {
			db.insert(aiProviderConfig).values({
				projectId: projectId ? Number(projectId) : null,
				provider: 'opencode', apiKey: '', model: model || 'auto', role
			}).run();
		}

		return json({ success: true, provider: 'opencode', role });
	}

	if (!apiKey) {
		throw error(400, 'API key is required for non-OpenCode providers');
	}

	const prov = createProvider(provider, apiKey, model);
	const isValid = await prov.validateKey();
	if (!isValid) {
		throw error(400, 'Invalid API key for provider');
	}

	const existing = db.select().from(aiProviderConfig)
		.where(eq(aiProviderConfig.role, role)).get();

	if (existing) {
		db.update(aiProviderConfig).set({ provider, apiKey, model: model || '' })
			.where(eq(aiProviderConfig.id, existing.id)).run();
	} else {
		db.insert(aiProviderConfig).values({
			projectId: projectId ? Number(projectId) : null,
			provider, apiKey, model: model || '', role
		}).run();
	}

	return json({ success: true, provider, role });
};
