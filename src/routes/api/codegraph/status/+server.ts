import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { getCodegraphStatus } from "$lib/server/codegraph/service";

export const GET: RequestHandler = async () => {
	const status = getCodegraphStatus();
	return json(status);
};