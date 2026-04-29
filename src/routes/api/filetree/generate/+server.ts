import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { generateFileTreeIndex, getFileTreeStatus } from "$lib/server/filetree/service";

export const POST: RequestHandler = async () => {
	const result = await generateFileTreeIndex();
	const status = getFileTreeStatus();
	return json({ ...result, status });
};
