import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { generateFileTree } from "../src/lib/server/filetree/generator.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");
const outputPath = resolve(projectRoot, ".whatsnext", "filetree.md");

console.log(`Scanning codebase at: ${projectRoot}`);
console.log(`Output: ${outputPath}\n`);

const result = generateFileTree(projectRoot, outputPath);

console.log(`\n=== File Tree Generation Complete ===`);
console.log(`  Files:     ${result.fileCount}`);
console.log(`  Dirs:      ${result.dirCount}`);
console.log(`  Lines:     ${result.lineCount}`);
console.log(`  Duration:  ${result.duration.toFixed(1)}ms`);
console.log(`  Timestamp: ${result.timestamp}`);
