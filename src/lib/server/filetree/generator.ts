import {
	readdirSync,
	statSync,
	writeFileSync,
	mkdirSync,
	existsSync,
	readFileSync,
} from "node:fs";
import { join, extname, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export interface FileTreeResult {
	fileCount: number;
	dirCount: number;
	lineCount: number;
	duration: number;
	timestamp: string;
	outputPath: string;
}

const IGNORE_DIRS = new Set([
	"node_modules",
	".git",
	".svelte-kit",
	".next",
	".nuxt",
	"dist",
	"build",
	"out",
	"bin",
	"obj",
	"target",
	"vendor",
	"__pycache__",
	".venv",
	"venv",
	"env",
	".tox",
	".mypy_cache",
	".pytest_cache",
	".cache",
	"coverage",
	".turbo",
	".vercel",
	".netlify",
	".whatsnext",
	".idea",
	".vscode",
	".vs",
	"tmp",
	"temp",
	"public",
	"static",
	"assets",
	"resources",
	"cypress",
	".playwright",
	".circleci",
	".github",
	"docs",
]);

const IGNORE_FILES = new Set([
	".DS_Store",
	"Thumbs.db",
	"nul",
	"package-lock.json",
	"yarn.lock",
	"pnpm-lock.yaml",
	"bun.lockb",
	".env",
	".env.local",
	".env.development.local",
	".env.test.local",
	".env.production.local",
]);

const CODE_EXTENSIONS = new Set([
	".ts",
	".tsx",
	".js",
	".jsx",
	".svelte",
	".vue",
	".py",
	".rb",
	".go",
	".rs",
	".java",
	".kt",
	".cs",
	".swift",
	".php",
	".html",
	".css",
	".scss",
	".json",
	".yaml",
	".yml",
	".toml",
	".md",
	".graphql",
	".prisma",
	".sql",
]);

const FILE_SIZE_LIMIT = 100_000;

interface TreeNode {
	name: string;
	path: string;
	isDir: boolean;
	children: TreeNode[];
	size: number;
	extension: string;
}

function buildTree(dirPath: string, rootDir: string): TreeNode | null {
	const name = dirPath === rootDir
		? dirPath.split(/[/\\]/).pop() || ""
		: dirPath.split(/[/\\]/).pop() || "";

	if (!statSync(dirPath, { throwIfNoEntry: false })?.isDirectory()) return null;

	const node: TreeNode = {
		name,
		path: relative(rootDir, dirPath) || ".",
		isDir: true,
		children: [],
		size: 0,
		extension: "",
	};

	try {
		const entries = readdirSync(dirPath, { withFileTypes: true }).sort((a, b) => {
			if (a.isDirectory() && !b.isDirectory()) return -1;
			if (!a.isDirectory() && b.isDirectory()) return 1;
			return a.name.localeCompare(b.name);
		});

		for (const entry of entries) {
			if (IGNORE_DIRS.has(entry.name)) continue;
			if (IGNORE_FILES.has(entry.name)) continue;
			if (entry.name.startsWith(".")) continue;

			const fullPath = join(dirPath, entry.name);

			if (entry.isDirectory()) {
				const child = buildTree(fullPath, rootDir);
				if (child && child.children.length > 0) {
					node.children.push(child);
				}
			} else {
				const ext = extname(entry.name).toLowerCase();
				const stat = statSync(fullPath);
				if (stat.size > FILE_SIZE_LIMIT) continue;
				if (!CODE_EXTENSIONS.has(ext) && ext !== "") continue;

				node.children.push({
					name: entry.name,
					path: relative(rootDir, fullPath),
					isDir: false,
					children: [],
					size: stat.size,
					extension: ext,
				});
			}
		}
	} catch {}

	return node;
}

function renderTree(node: TreeNode, prefix: string, isLast: boolean, isRoot: boolean): string[] {
	const lines: string[] = [];
	const connector = isRoot ? "" : isLast ? "└── " : "├── ";
	const childPrefix = isRoot ? "" : isLast ? "    " : "│   ";

	const label = node.isDir ? `${node.name}/` : node.name;
	lines.push(`${prefix}${connector}${label}`);

	const children = node.children;
	for (let i = 0; i < children.length; i++) {
		const child = children[i];
		const childIsLast = i === children.length - 1;
		const childLines = renderTree(child, prefix + childPrefix, childIsLast, false);
		lines.push(...childLines);
	}

	return lines;
}

function countNodes(node: TreeNode): { files: number; dirs: number } {
	let files = 0;
	let dirs = 0;
	if (node.isDir) {
		dirs++;
		for (const child of node.children) {
			const sub = countNodes(child);
			files += sub.files;
			dirs += sub.dirs;
		}
	} else {
		files++;
	}
	return { files, dirs };
}

function buildExtensionSummary(node: TreeNode): Map<string, number> {
	const counts = new Map<string, number>();

	function walk(n: TreeNode) {
		if (!n.isDir) {
			const ext = n.extension || "(no ext)";
			counts.set(ext, (counts.get(ext) || 0) + 1);
		}
		for (const child of n.children) walk(child);
	}

	walk(node);
	return counts;
}

export function generateFileTree(rootDir: string, outputPath: string): FileTreeResult {
	const start = performance.now();

	mkdirSync(dirname(outputPath), { recursive: true });

	const tree = buildTree(rootDir, rootDir);
	if (!tree) throw new Error(`Cannot read directory: ${rootDir}`);

	const counts = countNodes(tree);
	const extSummary = buildExtensionSummary(tree);

	const treeLines = renderTree(tree, "", false, true);

	const extEntries = [...extSummary.entries()]
		.sort((a, b) => b[1] - a[1])
		.slice(0, 20);

	const duration = performance.now() - start;
	const timestamp = new Date().toISOString();

	const md: string[] = [];
	md.push(`# File Tree: ${tree.name}`);
	md.push(``);
	md.push(`Generated: ${timestamp}`);
	md.push(`Files: ${counts.files} | Directories: ${counts.dirs - 1} | Duration: ${duration.toFixed(0)}ms`);
	md.push(``);

	if (extEntries.length > 0) {
		md.push(`## Extensions`);
		md.push(``);
		for (const [ext, count] of extEntries) {
			md.push(`- ${ext}: ${count}`);
		}
		md.push(``);
	}

	md.push(`## Structure`);
	md.push(``);
	md.push("```");
	for (const line of treeLines) {
		md.push(line);
	}
	md.push("```");

	writeFileSync(outputPath, md.join("\n"), "utf-8");

	return {
		fileCount: counts.files,
		dirCount: counts.dirs - 1,
		lineCount: treeLines.length,
		duration,
		timestamp,
		outputPath,
	};
}

export function loadFileTreeContent(outputPath: string): string | null {
	if (!existsSync(outputPath)) return null;
	try {
		return readFileSync(outputPath, "utf-8");
	} catch {
		return null;
	}
}
