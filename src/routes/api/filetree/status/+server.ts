import { json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { getFileTreeStatus } from "$lib/server/filetree/service";

export const GET: RequestHandler = async () => {
	const status = getFileTreeStatus();
	return json(status);
};
