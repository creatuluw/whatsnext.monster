import {
	startOpenCodeServer,
	stopOpenCodeServer,
} from "$lib/server/opencode-process";
import { sync } from "$lib/server/sync/file-sync";
import { generateCodegraph, getCodegraphStatus } from "$lib/server/codegraph/service";
import { generateFileTreeIndex, getFileTreeStatus } from "$lib/server/filetree/service";

export async function handle({ event, resolve }) {
	return resolve(event);
}

startOpenCodeServer().then((result) => {
	if (result.running) {
		console.log(
			`[whatsnext.monster] OpenCode integration active at ${result.url}`,
		);
	} else {
		console.warn(`[whatsnext.monster] OpenCode not available: ${result.error}`);
		console.warn(
			"[whatsnext.monster] AI features will require manual provider configuration.",
		);
	}
});

setTimeout(() => {
	sync.reconcile();
}, 2000);

setTimeout(() => {
	const current = getCodegraphStatus();
	if (current.status === "idle" || current.status === "stale") {
		console.log("[whatsnext.monster] Generating codebase ontology...");
		generateCodegraph();
	}
}, 3000);

setTimeout(() => {
	const current = getFileTreeStatus();
	if (current.status === "idle" || current.status === "stale") {
		console.log("[whatsnext.monster] Generating file tree...");
		generateFileTreeIndex();
	}
}, 3500);

process.on("SIGTERM", () => {
	stopOpenCodeServer();
	process.exit(0);
});

process.on("SIGINT", () => {
	stopOpenCodeServer();
	process.exit(0);
});
