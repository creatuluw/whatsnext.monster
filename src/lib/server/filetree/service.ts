import { resolve } from "node:path";
import { existsSync, statSync } from "node:fs";
import {
	generateFileTree,
	loadFileTreeContent,
	type FileTreeResult,
} from "./generator";

export type FileTreeStatus = "idle" | "running" | "ready" | "stale" | "error";

interface FileTreeState {
	status: FileTreeStatus;
	lastGenerated: string | null;
	fileCount: number;
	dirCount: number;
	lineCount: number;
	duration: number;
	error: string | null;
}

const FILETREE_PATH = resolve(process.cwd(), ".whatsnext", "filetree.md");

let state: FileTreeState = {
	status: "idle",
	lastGenerated: null,
	fileCount: 0,
	dirCount: 0,
	lineCount: 0,
	duration: 0,
	error: null,
};

let generationPromise: Promise<FileTreeResult> | null = null;

export function getFileTreePath(): string {
	return FILETREE_PATH;
}

export function getFileTreeStatus(): FileTreeState {
	if (
		state.status === "idle" &&
		existsSync(FILETREE_PATH) &&
		statSync(FILETREE_PATH).size > 0
	) {
		const content = loadFileTreeContent(FILETREE_PATH);
		if (content) {
			state = {
				status: "ready",
				lastGenerated: state.lastGenerated,
				fileCount: state.fileCount,
				dirCount: state.dirCount,
				lineCount: state.lineCount,
				duration: state.duration,
				error: null,
			};
		}
	}
	return state;
}

export function generateFileTreeIndex(): Promise<FileTreeResult> {
	if (generationPromise) return generationPromise;

	state.status = "running";
	state.error = null;

	generationPromise = new Promise((res) => {
		setImmediate(() => {
			try {
				const rootDir = process.cwd();
				const result = generateFileTree(rootDir, FILETREE_PATH);
				state = {
					status: "ready",
					lastGenerated: result.timestamp,
					fileCount: result.fileCount,
					dirCount: result.dirCount,
					lineCount: result.lineCount,
					duration: result.duration,
					error: null,
				};
				console.log(
					`[filetree] Generated: ${result.fileCount} files, ${result.dirCount} dirs in ${result.duration.toFixed(0)}ms`,
				);
				generationPromise = null;
				res(result);
			} catch (e: any) {
				state = {
					status: "error",
					lastGenerated: state.lastGenerated,
					fileCount: state.fileCount,
					dirCount: state.dirCount,
					lineCount: state.lineCount,
					duration: 0,
					error: e.message,
				};
				generationPromise = null;
				res({
					fileCount: 0,
					dirCount: 0,
					lineCount: 0,
					duration: 0,
					timestamp: new Date().toISOString(),
					outputPath: FILETREE_PATH,
				});
			}
		});
	});

	return generationPromise;
}

export function getFileTreeContext(): string {
	const content = loadFileTreeContent(FILETREE_PATH);
	if (!content) return "";
	return content;
}
