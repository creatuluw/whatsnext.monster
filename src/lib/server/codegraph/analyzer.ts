import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, extname, dirname, basename } from "node:path";
import {
	createEntity,
	createRelation,
	resetGraph,
	validateGraph,
	loadGraph,
} from "../ontology/graph";
import { CODEGRAPH_SCHEMA } from "../ontology/schema";
import type { Entity } from "../ontology/types";

export interface AnalysisResult {
	entityCount: number;
	relationCount: number;
	errors: string[];
	duration: number;
	timestamp: string;
}

interface ExtractedEntity {
	id: string;
	type: string;
	properties: Record<string, unknown>;
}

interface ExtractedRelation {
	from: string;
	rel: string;
	to: string;
}

function walkDir(dir: string, extensions: string[]): string[] {
	const results: string[] = [];
	if (!statSync(dir, { throwIfNoEntry: false })?.isDirectory()) return results;

	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const fullPath = join(dir, entry.name);
		if (entry.isDirectory()) {
			if (entry.name === "node_modules" || entry.name === ".svelte-kit" || entry.name === ".git" || entry.name === "build") continue;
			results.push(...walkDir(fullPath, extensions));
		} else if (extensions.some((ext) => entry.name.endsWith(ext))) {
			results.push(fullPath);
		}
	}
	return results;
}

function findExportId(entities: ExtractedEntity[], name: string): string | undefined {
	return entities.find(
		(e) => (e.properties.exportedName === name || e.properties.name === name),
	)?.id;
}

function findFileEntity(entities: ExtractedEntity[], filePath: string): ExtractedEntity | undefined {
	return entities.find(
		(e) => e.type === "CodeFile" && (e.properties.path === filePath || (e.properties.path as string)?.endsWith(filePath)),
	);
}

function resolveImportPath(importSpecifier: string, fromFile: string, srcRoot: string): string | null {
	if (importSpecifier.startsWith("$lib/")) {
		return "src/lib/" + importSpecifier.slice("$lib/".length);
	}
	if (importSpecifier.startsWith(".") || importSpecifier.startsWith("/")) {
		const fromDir = dirname(fromFile);
		const resolved = join(fromDir, importSpecifier).replace(/\\/g, "/");
		const candidates = [resolved, resolved + ".ts", resolved + ".js", resolved + ".svelte", resolved + "/index.ts", resolved + "/index.js"];
		for (const c of candidates) {
			const clean = c.replace(/\/+/g, "/");
			return clean;
		}
	}
	return null;
}

function extractImports(content: string, fromFile?: string, srcRoot?: string): string[] {
	const imports: string[] = [];
	const importRegex = /import\s+(?:type\s+)?(?:\{([^}]+)\}|(\w+))\s+from\s+['"]([^'"]+)['"]/g;
	let match;
	while ((match = importRegex.exec(content)) !== null) {
		const specifier = match[3];
		if (match[1]) {
			for (const name of match[1].split(",")) {
				imports.push(name.trim().split(/\s+as\s+/).pop()!.trim());
			}
		} else if (match[2]) {
			imports.push(match[2].trim());
		}
		if (fromFile && srcRoot) {
			const resolved = resolveImportPath(specifier, fromFile, srcRoot);
			if (resolved) imports.push(`path:${resolved}`);
		}
	}

	const dynImportRegex = /import\(['"]([^'"]+)['"]\)/g;
	while ((match = dynImportRegex.exec(content)) !== null) {
		imports.push(`module:${match[1]}`);
	}

	return imports;
}

function extractExports(content: string): { named: string[]; hasDefault: boolean } {
	const named: string[] = [];
	let hasDefault = false;

	const exportFuncRegex = /export\s+(?:async\s+)?function\s+(\w+)/g;
	let match;
	while ((match = exportFuncRegex.exec(content)) !== null) named.push(match[1]);

	const exportConstRegex = /export\s+(?:const|let|var)\s+(\w+)/g;
	while ((match = exportConstRegex.exec(content)) !== null) named.push(match[1]);

	const exportClassRegex = /export\s+class\s+(\w+)/g;
	while ((match = exportClassRegex.exec(content)) !== null) named.push(match[1]);

	const exportTypeRegex = /export\s+(?:type|interface)\s+(\w+)/g;
	while ((match = exportTypeRegex.exec(content)) !== null) named.push(match[1]);

	if (/export\s+default\s/.test(content)) hasDefault = true;

	return { named, hasDefault };
}

function extractFunctions(content: string): { name: string; exported: boolean; async: boolean }[] {
	const fns: { name: string; exported: boolean; async: boolean }[] = [];
	const regex = /(?:export\s+)?(?:async\s+)?function\s+(\w+)/g;
	let match;
	while ((match = regex.exec(content)) !== null) {
		const before = content.slice(Math.max(0, match.index - 20), match.index);
		fns.push({
			name: match[1],
			exported: before.includes("export"),
			async: before.includes("async"),
		});
	}

	const arrowRegex = /(?:export\s+)?(?:const|let)\s+(\w+)\s*=\s*(?:async\s*)?\(/g;
	while ((match = arrowRegex.exec(content)) !== null) {
		const before = content.slice(Math.max(0, match.index - 20), match.index);
		fns.push({
			name: match[1],
			exported: before.includes("export"),
			async: before.includes("async"),
		});
	}

	return fns;
}

function extractClasses(content: string): { name: string; exported: boolean }[] {
	const classes: { name: string; exported: boolean }[] = [];
	const regex = /(?:export\s+)?class\s+(\w+)/g;
	let match;
	while ((match = regex.exec(content)) !== null) {
		const before = content.slice(Math.max(0, match.index - 20), match.index);
		classes.push({ name: match[1], exported: before.includes("export") });
	}
	return classes;
}

function extractInterfaces(content: string): { name: string; exported: boolean }[] {
	const ifaces: { name: string; exported: boolean }[] = [];
	const regex = /(?:export\s+)?interface\s+(\w+)/g;
	let match;
	while ((match = regex.exec(content)) !== null) {
		const before = content.slice(Math.max(0, match.index - 20), match.index);
		ifaces.push({ name: match[1], exported: before.includes("export") });
	}
	return ifaces;
}

function detectLanguage(filePath: string): string {
	const ext = extname(filePath);
	switch (ext) {
		case ".ts": return "typescript";
		case ".svelte": return "svelte";
		case ".js": return "javascript";
		case ".css": return "css";
		default: return "typescript";
	}
}

function resolveSvelteKitRoute(filePath: string, srcRoot: string): string {
	const rel = relative(join(srcRoot, "routes"), filePath);
	const dir = dirname(rel);
	const filename = basename(rel, ".svelte");
	let routePath = "/" + dir.replace(/\\/g, "/").replace(/\([^)]+\)\//g, "");
	if (routePath !== "/") routePath = routePath.replace(/\/$/, "");
	if (filename.startsWith("+page")) return routePath || "/";
	if (filename.startsWith("+layout")) return routePath + " (layout)";
	if (filename.startsWith("+error")) return routePath + " (error)";
	if (filename.startsWith("+loading")) return routePath + " (loading)";
	return routePath;
}

function isSvelteKitServerFile(filePath: string): boolean {
	return filePath.endsWith("+server.ts") || filePath.endsWith("+server.js");
}

function extractApiMethod(content: string): string[] {
	const methods: string[] = [];
	const funcRegex = /export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g;
	let match;
	while ((match = funcRegex.exec(content)) !== null) {
		methods.push(match[1]);
	}
	const constRegex = /export\s+const\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\s*:\s*RequestHandler/g;
	while ((match = constRegex.exec(content)) !== null) {
		methods.push(match[1]);
	}
	return methods;
}

export function analyzeCodebase(
	projectRoot: string,
	graphPath: string,
): AnalysisResult {
	const start = performance.now();
	const srcRoot = join(projectRoot, "src");
	const entities: ExtractedEntity[] = [];
	const relations: ExtractedRelation[] = [];

	resetGraph(graphPath);

	const projectFile = createEntity("Module", {
		name: "whatsnext.monster",
		path: ".",
		language: "typescript",
		description: "AI-powered task management platform",
	}, graphPath);
	entities.push({ id: projectFile.id, type: projectFile.type, properties: projectFile.properties });

	const srcEntity = createEntity("Module", {
		name: "src",
		path: "src/",
		language: "typescript",
	}, graphPath);
	entities.push({ id: srcEntity.id, type: srcEntity.type, properties: srcEntity.properties });
	createRelation(srcEntity.id, "depends_on", projectFile.id, graphPath);

	const tsFiles = walkDir(srcRoot, [".ts", ".js"]);
	const svelteFiles = walkDir(srcRoot, [".svelte"]);
	const allFiles = [...tsFiles, ...svelteFiles];

	const fileEntities = new Map<string, ExtractedEntity>();

	for (const filePath of allFiles) {
		const relPath = relative(projectRoot, filePath).replace(/\\/g, "/");
		const content = readFileSync(filePath, "utf-8");
		const language = detectLanguage(filePath);
		const ext = extname(filePath);

		const fileEntity = createEntity("CodeFile", {
			path: relPath,
			language,
			size: content.length,
			lines: content.split("\n").length,
		}, graphPath);
		const extracted: ExtractedEntity = { id: fileEntity.id, type: fileEntity.type, properties: fileEntity.properties };
		entities.push(extracted);
		fileEntities.set(relPath, extracted);

		const parentDir = dirname(relPath);
		const parentModule = entities.find(
			(e) => e.type === "Module" && e.properties.path === parentDir + "/",
		);
		if (parentModule) {
			createRelation(parentModule.id, "contains", fileEntity.id, graphPath);
		} else {
			createRelation(srcEntity.id, "contains", fileEntity.id, graphPath);
		}

		if (ext === ".svelte") {
			const componentName = basename(filePath, ".svelte");
			const isPage = filePath.includes("+page");
			const isLayout = filePath.includes("+layout");
			const isError = filePath.includes("+error");
			let componentType: string = "component";
			if (isPage) componentType = "page";
			else if (isLayout) componentType = "layout";
			else if (isError) componentType = "error";

			const compEntity = createEntity("Component", {
				name: componentName,
				filePath: relPath,
				component_type: componentType,
				route: resolveSvelteKitRoute(filePath, srcRoot),
			}, graphPath);
			entities.push({ id: compEntity.id, type: compEntity.type, properties: compEntity.properties });
			createRelation(fileEntity.id, "contains", compEntity.id, graphPath);

			if (isPage || isLayout) {
				const routeEntity = createEntity("Route", {
					path: resolveSvelteKitRoute(filePath, srcRoot),
					filePath: relPath,
				}, graphPath);
				entities.push({ id: routeEntity.id, type: routeEntity.type, properties: routeEntity.properties });
				createRelation(fileEntity.id, "contains", routeEntity.id, graphPath);
				createRelation(routeEntity.id, "renders", compEntity.id, graphPath);
			}

			const scriptMatch = content.match(/<script[^>]*lang=["']ts["'][^>]*>([\s\S]*?)<\/script>/);
			const scriptContent = scriptMatch ? scriptMatch[1] : "";

			if (scriptContent) {
				const imports = extractImports(scriptContent, relPath, srcRoot);
				for (const imp of imports) {
					relations.push({ from: compEntity.id, rel: "imports", to: imp });
				}

				const fns = extractFunctions(scriptContent);
				for (const fn of fns) {
					const fnEntity = createEntity("Function", {
						name: fn.name,
						filePath: relPath,
						exported: fn.exported,
						async: fn.async,
						parentComponent: componentName,
					}, graphPath);
					entities.push({ id: fnEntity.id, type: fnEntity.type, properties: fnEntity.properties });
					createRelation(fileEntity.id, "contains", fnEntity.id, graphPath);
					if (fn.exported) {
						createRelation(fileEntity.id, "exports", fnEntity.id, graphPath);
					}
				}
			}
		}

		if (ext === ".ts" || ext === ".js") {
			if (isSvelteKitServerFile(filePath)) {
				const methods = extractApiMethod(content);
				const apiRoute = resolveSvelteKitRoute(dirname(filePath), srcRoot);
				for (const method of methods) {
					const apiEntity = createEntity("APIEndpoint", {
						path: apiRoute,
						method,
						filePath: relPath,
					}, graphPath);
					entities.push({ id: apiEntity.id, type: apiEntity.type, properties: apiEntity.properties });
					createRelation(fileEntity.id, "contains", apiEntity.id, graphPath);
				}
			}

			const fns = extractFunctions(content);
			for (const fn of fns) {
				const fnEntity = createEntity("Function", {
					name: fn.name,
					filePath: relPath,
					exported: fn.exported,
					async: fn.async,
					exportedName: fn.exported ? fn.name : undefined,
				}, graphPath);
				entities.push({ id: fnEntity.id, type: fnEntity.type, properties: fnEntity.properties });
				createRelation(fileEntity.id, "contains", fnEntity.id, graphPath);
				if (fn.exported) {
					createRelation(fileEntity.id, "exports", fnEntity.id, graphPath);
				}
			}

			for (const cls of extractClasses(content)) {
				const clsEntity = createEntity("Class", {
					name: cls.name,
					filePath: relPath,
					exported: cls.exported,
					exportedName: cls.exported ? cls.name : undefined,
				}, graphPath);
				entities.push({ id: clsEntity.id, type: clsEntity.type, properties: clsEntity.properties });
				createRelation(fileEntity.id, "contains", clsEntity.id, graphPath);
				if (cls.exported) {
					createRelation(fileEntity.id, "exports", clsEntity.id, graphPath);
				}
			}

			for (const iface of extractInterfaces(content)) {
				const ifaceEntity = createEntity("Interface", {
					name: iface.name,
					filePath: relPath,
					exported: iface.exported,
					exportedName: iface.exported ? iface.name : undefined,
				}, graphPath);
				entities.push({ id: ifaceEntity.id, type: ifaceEntity.type, properties: ifaceEntity.properties });
				createRelation(fileEntity.id, "contains", ifaceEntity.id, graphPath);
				if (iface.exported) {
					createRelation(fileEntity.id, "exports", ifaceEntity.id, graphPath);
				}
			}

			if (filePath.endsWith("schema.ts") && filePath.includes("db")) {
				const tableRegex = /export\s+const\s+(\w+)\s*=\s*sqliteTable\(/g;
				let tableMatch;
				while ((tableMatch = tableRegex.exec(content)) !== null) {
					const tableEntity = createEntity("DatabaseTable", {
						name: tableMatch[1],
						filePath: relPath,
					}, graphPath);
					entities.push({ id: tableEntity.id, type: tableEntity.type, properties: tableEntity.properties });
					createRelation(fileEntity.id, "contains", tableEntity.id, graphPath);
				}
			}

			if (filePath.includes("ai/providers")) {
				const providerRegex = /(?:export\s+)?(?:class|const)\s+(\w+Provider)/g;
				let providerMatch;
				while ((providerMatch = providerRegex.exec(content)) !== null) {
					const aiEntity = createEntity("AIFunction", {
						name: providerMatch[1],
						provider: basename(dirname(filePath)),
						filePath: relPath,
					}, graphPath);
					entities.push({ id: aiEntity.id, type: aiEntity.type, properties: aiEntity.properties });
					createRelation(fileEntity.id, "contains", aiEntity.id, graphPath);
				}
			}

			const imports = extractImports(content, relPath, srcRoot);
			for (const imp of imports) {
				relations.push({ from: fileEntity.id, rel: "imports", to: imp });
			}
		}
	}

	const exportMap = new Map<string, string>();
	for (const e of entities) {
		if (e.properties.exportedName) {
			exportMap.set(e.properties.exportedName as string, e.id);
		}
	}

	const fileByPath = new Map<string, string>();
	for (const e of entities) {
		if (e.type === "CodeFile" && e.properties.path) {
			fileByPath.set(e.properties.path as string, e.id);
		}
	}

	for (const rel of relations) {
		if (rel.rel === "imports") {
			if (rel.to.startsWith("path:")) {
				const resolvedPath = rel.to.slice("path:".length);
				const candidates = [resolvedPath, resolvedPath + ".ts", resolvedPath + ".svelte"];
				for (const c of candidates) {
					const targetId = fileByPath.get(c);
					if (targetId) {
						createRelation(rel.from, "imports", targetId, graphPath);
						break;
					}
				}
			} else {
				const targetId = exportMap.get(rel.to);
				if (targetId) {
					createRelation(rel.from, "imports", targetId, graphPath);
				}
			}
		}
	}

	const { entities: finalEntities, relations: finalRelations } = loadGraph(graphPath);
	const errors = validateGraph(graphPath, CODEGRAPH_SCHEMA);
	const duration = performance.now() - start;

	return {
		entityCount: finalEntities.size,
		relationCount: finalRelations.length,
		errors: errors.map((e) => `${e.entityId}: ${e.message}`),
		duration,
		timestamp: new Date().toISOString(),
	};
}