import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isOpenCodeAvailable } from '$lib/server/ai/providers/opencode';

export const GET: RequestHandler = async () => {
	const status = await isOpenCodeAvailable();
	return json(status);
};
