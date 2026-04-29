import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { streamWithFallback } from "$lib/server/ai/factory";
import { getCodegraphStatus, buildCodegraphContext } from "$lib/server/codegraph/service";
import { getCodebaseContext } from "$lib/server/utils/codebase-reader";

export const POST: RequestHandler = async ({ params }) => {
	const projectId = Number(params.id);

	const codegraphStatus = getCodegraphStatus();

	let codebaseContext: string;

	if (codegraphStatus.status === "ready") {
		codebaseContext = buildCodegraphContext();
		console.log(`[analyze-codebase] Using codegraph ontology (${codegraphStatus.entityCount} entities, ${codegraphStatus.relationCount} relations)`);
	} else {
		codebaseContext = getCodebaseContext(projectId);
		console.log(`[analyze-codebase] Codegraph not ready (status: ${codegraphStatus.status}), falling back to file scanning`);
	}

	const systemPrompt = `IMPORTANT: You must NOT use any tools or read any files. You already have all the context you need below. Just respond with your analysis directly as text.

You are an expert codebase analyst. Analyze the following codebase and extract project information from it. Fill out as many fields as you can based on what you find in the code.

CRITICAL - STATUS UPDATES:
As you analyze the codebase, you MUST output short status updates describing what you are currently examining or thinking about. Each status line must be on its own line in this exact format:
___STATUS___Your status message here

Output status updates FREQUENTLY as you work — at least one for every file or area you examine. Examples:
___STATUS___Scanning package.json for dependencies...
___STATUS___Found SvelteKit framework with TypeScript...
___STATUS___Examining database schema and ORM layer...
___STATUS___Reviewing API route structure...
___STATUS___Analyzing authentication and middleware...
___STATUS___Building project info summary...

After your status updates, provide your final analysis AND the form fill data in this EXACT format:

___FORM_FILL___
VISION: [one sentence project vision]
TARGET_USERS: [who the product is for]
PROBLEM_STATEMENT: [what problem does this solve - 2-3 sentences]
KEY_BENIFITS: [main benefits, comma separated]
TECH_STACK: [technologies, frameworks, tools used - be specific about versions if visible]
SUCCESS_METRICS: [how success would be measured]
COMPETITORS: [existing alternatives if identifiable, or "Not identifiable from codebase"]
CONSTRAINTS: [any technical, business, or resource constraints visible]
___END_FILL___

Only include fields you have enough information for. Between the status updates and the FORM_FILL block, provide a brief 2-3 sentence summary of what you found.`;

	const prompt = `${systemPrompt}\n\nCodebase to analyze:\n---\n${codebaseContext}\n---`;

	try {
		const stream = await streamWithFallback(projectId, prompt, 4000);

		return new Response(stream, {
			headers: {
				"Content-Type": "text/plain; charset=utf-8",
				"Transfer-Encoding": "chunked",
				"Cache-Control": "no-cache",
			},
		});
	} catch (e: any) {
		throw error(500, `AI provider error: ${e.message}`);
	}
};