import { resolve } from "node:path";
import { existsSync, statSync } from "node:fs";
import { analyzeCodebase } from "$lib/server/codegraph/analyzer";
import { loadGraph } from "$lib/server/ontology/graph";
import type { AnalysisResult } from "$lib/server/codegraph/analyzer";
import type { Entity } from "$lib/server/ontology/types";

export type CodegraphStatus = "idle" | "running" | "ready" | "stale" | "error";

interface CodegraphState {
	status: CodegraphStatus;
	lastGenerated: string | null;
	entityCount: number;
	relationCount: number;
	duration: number;
	error: string | null;
}

const GRAPH_PATH = resolve(process.cwd(), ".whatsnext", "codegraph", "graph.jsonl");

let state: CodegraphState = {
	status: "idle",
	lastGenerated: null,
	entityCount: 0,
	relationCount: 0,
	duration: 0,
	error: null,
};

let generationPromise: Promise<AnalysisResult> | null = null;

export function getCodegraphPath(): string {
	return GRAPH_PATH;
}

export function getCodegraphStatus(): CodegraphState {
	if (state.status === "idle" && existsSync(GRAPH_PATH) && statSync(GRAPH_PATH).size > 0) {
		try {
			const { entities, relations } = loadGraph(GRAPH_PATH);
			state = {
				status: "ready",
				lastGenerated: state.lastGenerated,
				entityCount: entities.size,
				relationCount: relations.length,
				duration: state.duration,
				error: null,
			};
		} catch {
			state.status = "error";
			state.error = "Failed to load graph";
		}
	}
	return state;
}

export function generateCodegraph(): Promise<AnalysisResult> {
	if (generationPromise) return generationPromise;

	state.status = "running";
	state.error = null;

	generationPromise = new Promise((resolve) => {
		setImmediate(async () => {
			try {
				const result = analyzeCodebase(process.cwd(), GRAPH_PATH);
				state = {
					status: "ready",
					lastGenerated: result.timestamp,
					entityCount: result.entityCount,
					relationCount: result.relationCount,
					duration: result.duration,
					error: null,
				};
				console.log(
					`[codegraph] Generated: ${result.entityCount} entities, ${result.relationCount} relations in ${result.duration.toFixed(0)}ms`,
				);
				generationPromise = null;
				resolve(result);
			} catch (e: any) {
				state = {
					status: "error",
					lastGenerated: state.lastGenerated,
					entityCount: state.entityCount,
					relationCount: state.relationCount,
					duration: 0,
					error: e.message,
				};
				generationPromise = null;
				resolve({ entityCount: 0, relationCount: 0, errors: [e.message], duration: 0, timestamp: new Date().toISOString() });
			}
		});
	});

	return generationPromise;
}

export function buildCodegraphContext(): string {
	const { entities, relations } = loadGraph(GRAPH_PATH);
	if (entities.size === 0) return "";

	const files: Entity[] = [];
	const functions: Entity[] = [];
	const components: Entity[] = [];
	const routes: Entity[] = [];
	const apiEndpoints: Entity[] = [];
	const dbTables: Entity[] = [];
	const interfaces: Entity[] = [];
	const classes: Entity[] = [];
	const modules: Entity[] = [];
	const aiFunctions: Entity[] = [];

	for (const entity of entities.values()) {
		switch (entity.type) {
			case "CodeFile": files.push(entity); break;
			case "Function": functions.push(entity); break;
			case "Component": components.push(entity); break;
			case "Route": routes.push(entity); break;
			case "APIEndpoint": apiEndpoints.push(entity); break;
			case "DatabaseTable": dbTables.push(entity); break;
			case "Interface": interfaces.push(entity); break;
			case "Class": classes.push(entity); break;
			case "Module": modules.push(entity); break;
			case "AIFunction": aiFunctions.push(entity); break;
		}
	}

	const importsByFile = new Map<string, string[]>();
	for (const rel of relations) {
		if (rel.rel === "imports") {
			if (!importsByFile.has(rel.from)) importsByFile.set(rel.from, []);
			const fromEntity = entities.get(rel.from);
			const toEntity = entities.get(rel.to);
			const label = toEntity
				? `${toEntity.type}:${toEntity.properties.name || toEntity.properties.path || rel.to}`
				: rel.to;
			importsByFile.get(rel.from)!.push(label);
		}
	}

	let ctx = `CODEBASE ONTOLOGY (${entities.size} entities, ${relations.length} relations)\n`;
	ctx += `Generated: ${state.lastGenerated || "unknown"}\n\n`;

	if (modules.length) {
		ctx += `MODULES:\n`;
		for (const m of modules) {
			ctx += `  ${m.properties.name} (${m.properties.path})\n`;
		}
		ctx += `\n`;
	}

	if (routes.length) {
		ctx += `ROUTES (${routes.length}):\n`;
		for (const r of routes) {
			ctx += `  ${r.properties.path} <- ${r.properties.filePath}\n`;
		}
		ctx += `\n`;
	}

	if (apiEndpoints.length) {
		ctx += `API ENDPOINTS (${apiEndpoints.length}):\n`;
		for (const ep of apiEndpoints) {
			ctx += `  ${ep.properties.method} ${ep.properties.path} <- ${ep.properties.filePath}\n`;
		}
		ctx += `\n`;
	}

	if (dbTables.length) {
		ctx += `DATABASE TABLES (${dbTables.length}):\n`;
		for (const t of dbTables) {
			ctx += `  ${t.properties.name} <- ${t.properties.filePath}\n`;
		}
		ctx += `\n`;
	}

	if (components.length) {
		ctx += `COMPONENTS (${components.length}):\n`;
		for (const c of components) {
			const type = c.properties.component_type || "component";
			ctx += `  [${type}] ${c.properties.name} <- ${c.properties.filePath}\n`;
		}
		ctx += `\n`;
	}

	if (interfaces.length) {
		ctx += `INTERFACES (${interfaces.length}):\n`;
		for (const i of interfaces) {
			const exp = i.properties.exported ? "exported" : "internal";
			ctx += `  [${exp}] ${i.properties.name} <- ${i.properties.filePath}\n`;
		}
		ctx += `\n`;
	}

	if (classes.length) {
		ctx += `CLASSES (${classes.length}):\n`;
		for (const c of classes) {
			const exp = c.properties.exported ? "exported" : "internal";
			ctx += `  [${exp}] ${c.properties.name} <- ${c.properties.filePath}\n`;
		}
		ctx += `\n`;
	}

	if (aiFunctions.length) {
		ctx += `AI PROVIDERS (${aiFunctions.length}):\n`;
		for (const a of aiFunctions) {
			ctx += `  ${a.properties.name} (provider: ${a.properties.provider}) <- ${a.properties.filePath}\n`;
		}
		ctx += `\n`;
	}

	const exportedFns = functions.filter((f) => f.properties.exported);
	if (exportedFns.length) {
		ctx += `EXPORTED FUNCTIONS (${exportedFns.length}):\n`;
		for (const f of exportedFns) {
			const async = f.properties.async ? "async " : "";
			ctx += `  ${async}${f.properties.name}() <- ${f.properties.filePath}\n`;
		}
		ctx += `\n`;
	}

	ctx += `IMPORT GRAPH (key connections):\n`;
	for (const [fileId, imports] of importsByFile) {
		if (imports.length === 0) continue;
		const file = entities.get(fileId);
		if (!file) continue;
		const name = file.properties.path || file.properties.name || fileId;
		ctx += `  ${name} imports:\n`;
		for (const imp of imports.slice(0, 10)) {
			ctx += `    -> ${imp}\n`;
		}
		if (imports.length > 10) ctx += `    ... and ${imports.length - 10} more\n`;
	}

	return ctx;
}