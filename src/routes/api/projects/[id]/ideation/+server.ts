import { error } from "@sveltejs/kit";
import type { RequestHandler } from "./$types";
import { streamWithRealFallback } from "$lib/server/ai/factory";
import { getProjectContext } from "$lib/server/utils/codebase-reader";
import { getFileTreeContext, getFileTreeStatus } from "$lib/server/filetree/service";
import { getCodegraphStatus, buildCodegraphContext } from "$lib/server/codegraph/service";

export const POST: RequestHandler = async ({ params, request }) => {
	const projectId = Number(params.id);
	const body = (await request.json().catch(() => ({})) as { specType?: string; parentId?: number });
	const specType = body.specType || "prd";

	const projectContext = getProjectContext(projectId);

	const filetreeStatus = getFileTreeStatus();
	let filetreeContext = "";
	if (filetreeStatus.status === "ready") {
		filetreeContext = getFileTreeContext();
	}

	const codegraph = getCodegraphStatus();
	let codegraphContext = "";
	if (codegraph.status === "ready") {
		codegraphContext = buildCodegraphContext();
	}

	const typeLabel = specType === "feature" ? "feature" : "PRD";

	const systemPrompt = `You are an expert product strategist and software architect. Based on the project info and codebase structure below, brainstorm new ${typeLabel} directions — improvements, new capabilities, high-value additions, and quick wins.

You have the full file tree as your primary context. If you need deeper details about specific components, routes, APIs or dependencies, the CODEBASE ONTOLOGY section provides that.

CRITICAL - STATUS UPDATES:
As you analyze, output short status updates on their own lines:
___STATUS___Your status message here

Output status updates FREQUENTLY — at least one for every area you examine.

After your analysis, present 4-6 concrete directions. For EACH direction provide:
- **Name**: A short, memorable name
- **Why**: Why this direction matters (1-2 sentences tying it to existing work and project goals)
- **What**: Brief description of what would be built and how users benefit
- **Effort**: Quick estimate (Quick win / Medium / Large)
- **Impact**: Expected impact (High / Medium / Low)

Structure your response as a numbered list with clear headings. Be specific — reference existing files, PRDs, features, tasks, and gaps. Prioritize directions that build on what's already there or fill obvious gaps.

End by asking the user which direction(s) they want to explore, and offer to generate a full ${typeLabel} for any of them.`;

	let prompt = systemPrompt;

	prompt += `\n\nPROJECT STATUS:\n${projectContext}`;

	if (filetreeContext) {
		prompt += `\n\nFILE TREE (primary codebase context):\n${filetreeContext}`;
	}

	if (codegraphContext && codegraphContext.length < 8000) {
		prompt += `\n\nCODEBASE ONTOLOGY (deeper context — routes, APIs, components, dependencies):\n${codegraphContext}`;
	}

	console.log(`[ideation] project=${projectContext.length}, filetree=${filetreeContext.length}, codegraph=${codegraphContext.length}, total=${prompt.length}`);

	try {
		const stream = await streamWithRealFallback(projectId, prompt, 4000);

		return new Response(stream, {
			headers: {
				"Content-Type": "text/plain; charset=utf-8",
				"Transfer-Encoding": "chunked",
				"Cache-Control": "no-cache",
			},
		});
	} catch (e: any) {
		console.error(`[ideation] Error:`, e.message, e.cause?.message || '');
		throw error(500, `AI provider error: ${e.message}`);
	}
};
