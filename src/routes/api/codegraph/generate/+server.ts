import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { generateCodegraph, getCodegraphStatus } from "$lib/server/codegraph/service";

export const POST: RequestHandler = async () => {
	const result = await generateCodegraph();
	const status = getCodegraphStatus();
	return json({ ...result, status });
};