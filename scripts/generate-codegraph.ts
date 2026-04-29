import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeCodebase } from "../src/lib/server/codegraph/analyzer.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, "..");
const graphPath = resolve(projectRoot, ".whatsnext", "codegraph", "graph.jsonl");

console.log(`Analyzing codebase at: ${projectRoot}`);
console.log(`Output: ${graphPath}\n`);

const result = analyzeCodebase(projectRoot, graphPath);

console.log(`\n=== Codegraph Generation Complete ===`);
console.log(`  Entities:  ${result.entityCount}`);
console.log(`  Relations: ${result.relationCount}`);
console.log(`  Duration:  ${result.duration.toFixed(1)}ms`);
console.log(`  Timestamp: ${result.timestamp}`);

if (result.errors.length > 0) {
	console.log(`\n  Validation Errors (${result.errors.length}):`);
	for (const err of result.errors.slice(0, 20)) {
		console.log(`    - ${err}`);
	}
	if (result.errors.length > 20) {
		console.log(`    ... and ${result.errors.length - 20} more`);
	}
} else {
	console.log(`\n  Validation: PASSED`);
}