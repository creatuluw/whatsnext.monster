import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getProviderForProject } from '$lib/server/ai/factory';
import { isOpenCodeAvailable } from '$lib/server/ai/providers/opencode';

export const GET: RequestHandler = async ({ params }) => {
	const projectId = Number(params.id);

	const mainProvider = await getProviderForProject(projectId, 'main');
	if (mainProvider) {
		return json({ available: true, source: 'project-provider' });
	}

	const fallbackProvider = await getProviderForProject(projectId, 'fallback');
	if (fallbackProvider) {
		return json({ available: true, source: 'fallback-provider' });
	}

	const opencode = await isOpenCodeAvailable();
	if (opencode.available) {
		return json({ available: true, source: 'opencode', model: opencode.model });
	}

	return json({
		available: false,
		source: null,
		error: opencode.error || 'No AI provider configured. Configure one in Settings, or start OpenCode with: opencode serve'
	});
};
