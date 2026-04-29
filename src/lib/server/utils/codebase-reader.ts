import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, extname } from "node:path";
import { db } from "$lib/server/db";
import { projects, specs, tasks, projectInfo } from "$lib/server/db/schema";
import { eq } from "drizzle-orm";

const KEY_FILES = [
  "package.json",
  "composer.json",
  "Cargo.toml",
  "go.mod",
  "pom.xml",
  "build.gradle",
  "requirements.txt",
  "Pipfile",
  "pyproject.toml",
  "Gemfile",
  "mix.exs",
  "pubspec.yaml",
  "project.clj",
  "deps.edn",
  "README.md",
  "README.txt",
  "README",
  "docker-compose.yml",
  "docker-compose.yaml",
  "Dockerfile",
  ".env.example",
  "tsconfig.json",
  "next.config.js",
  "next.config.mjs",
  "next.config.ts",
  "svelte.config.js",
  "vite.config.ts",
  "vite.config.js",
  "nuxt.config.ts",
  "nuxt.config.js",
  "angular.json",
  "vue.config.js",
  "gatsby-config.js",
  "remix.config.js",
  "webpack.config.js",
  "rollup.config.js",
  "esbuild.config.js",
  "Makefile",
  "CMakeLists.txt",
  "build.sbt",
  "setup.py",
  "setup.cfg",
  "manage.py",
  "rails",
  "config.ru",
];

const IGNORE_DIRS = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  ".nuxt",
  ".svelte-kit",
  "vendor",
  "__pycache__",
  ".venv",
  "venv",
  "env",
  ".env",
  ".tox",
  ".mypy_cache",
  ".pytest_cache",
  "coverage",
  ".cache",
  "target",
  "bin",
  "obj",
  ".idea",
  ".vscode",
  ".vs",
  "out",
  "tmp",
  "temp",
  ".turbo",
  ".vercel",
  ".netlify",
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

export function getDirectoryTree(
  dirPath: string,
  depth: number = 0,
  maxDepth: number = 3
): string {
  if (depth > maxDepth) return "";
  let result = "";
  try {
    const entries = readdirSync(dirPath, { withFileTypes: true }).sort((a, b) => {
      if (a.isDirectory() && !b.isDirectory()) return -1;
      if (!a.isDirectory() && b.isDirectory()) return 1;
      return a.name.localeCompare(b.name);
    });

    for (const entry of entries) {
      if (IGNORE_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
      const indent = "  ".repeat(depth);
      if (entry.isDirectory()) {
        const subPath = join(dirPath, entry.name);
        result += `${indent}${entry.name}/\n`;
        result += getDirectoryTree(subPath, depth + 1, maxDepth);
      } else {
        result += `${indent}${entry.name}\n`;
      }
    }
  } catch {}
  return result;
}

export function readKeyFiles(dirPath: string): string {
  let result = "";
  for (const file of KEY_FILES) {
    const filePath = join(dirPath, file);
    if (existsSync(filePath)) {
      try {
        const stat = statSync(filePath);
        if (stat.size > 50000) continue;
        const content = readFileSync(filePath, "utf-8").slice(0, 10000);
        result += `\n--- ${file} ---\n${content}\n`;
      } catch {}
    }
  }

  try {
    const srcDir = join(dirPath, "src");
    if (existsSync(srcDir) && statSync(srcDir).isDirectory()) {
      const srcFiles = readdirSync(srcDir, { withFileTypes: true, recursive: true });
      const codeExts = new Set([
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
      ]);
      let sampled = "";
      let count = 0;
      for (const entry of srcFiles) {
        if (count >= 15) break;
        if (entry.isDirectory()) continue;
        const ext = extname(entry.name);
        if (!codeExts.has(ext)) continue;
        const fullPath = join(srcDir, entry.parentPath ?? "", entry.name);
        try {
          const stat = statSync(fullPath);
          if (stat.size > 20000) continue;
          const content = readFileSync(fullPath, "utf-8").slice(0, 3000);
          sampled += `\n--- src/${entry.parentPath ? entry.parentPath.replace(srcDir, "").replace(/^[\\/]/, "") + "/" : ""}${entry.name} ---\n${content}\n`;
          count++;
        } catch {}
      }
      if (sampled) result += `\n=== Source file samples ===${sampled}`;
    }
  } catch {}

  return result;
}

export function resolveProjectFolder(projectId: number): string {
  const project = db.select().from(projects).where(eq(projects.id, projectId)).get();
  if (!project) return "";

  const rawFolderPath = project.folderPath?.trim();
  let resolvedPath = rawFolderPath || "";

  if (resolvedPath && existsSync(resolvedPath) && statSync(resolvedPath).isDirectory()) {
    return resolvedPath;
  }

  if (resolvedPath) {
    const candidates = [
      resolvedPath,
      join(process.cwd(), resolvedPath),
      join(process.cwd(), "..", resolvedPath),
      join(process.cwd(), "..", "..", resolvedPath),
    ];
    const found = candidates.find((c) => existsSync(c) && statSync(c).isDirectory());
    if (found) return found;
  }

  return process.cwd();
}

export function getCodebaseContext(projectId: number): string {
  const resolvedPath = resolveProjectFolder(projectId);
  const project = db.select().from(projects).where(eq(projects.id, projectId)).get();

  const directoryTree = getDirectoryTree(resolvedPath);
  const keyFilesContent = readKeyFiles(resolvedPath);

  return `
PROJECT NAME: ${project?.name || "Unknown"}
PROJECT DESCRIPTION: ${project?.description || "N/A"}

DIRECTORY STRUCTURE:
${directoryTree || "Could not read directory structure."}

KEY CONFIGURATION & DOCUMENTATION FILES:
${keyFilesContent || "No key configuration files found."}
`.trim();
}

export function getProjectContext(projectId: number): string {
  const infoRows = db
    .select()
    .from(projectInfo)
    .where(eq(projectInfo.projectId, projectId))
    .all();
  const info = infoRows.length > 0 ? infoRows[0] : null;

  let context = "";

  if (info) {
    context += "PROJECT INFO:\n";
    if (info.vision) context += `  Vision: ${info.vision}\n`;
    if (info.targetUsers) context += `  Target Users: ${info.targetUsers}\n`;
    if (info.problemStatement) context += `  Problem: ${info.problemStatement}\n`;
    if (info.keyBenefits) context += `  Key Benefits: ${info.keyBenefits}\n`;
    if (info.techStack) context += `  Tech Stack: ${info.techStack}\n`;
    if (info.successMetrics) context += `  Success Metrics: ${info.successMetrics}\n`;
    if (info.competitors) context += `  Competitors: ${info.competitors}\n`;
    if (info.constraints) context += `  Constraints: ${info.constraints}\n`;
    context += "\n";
  }

  const allSpecs = db.select().from(specs).where(eq(specs.projectId, projectId)).all();
  const prds = allSpecs.filter((s) => s.type === "prd");
  const features = allSpecs.filter((s) => s.type === "feature");

  if (prds.length > 0) {
    context += "EXISTING PRDS:\n";
    for (const prd of prds) {
      context += `  - "${prd.title}" (status: ${prd.status})\n`;
      if (prd.description) context += `    ${prd.description}\n`;
      const prdFeatures = features.filter((f) => f.parentId === prd.id);
      if (prdFeatures.length > 0) {
        context += `    Features:\n`;
        for (const f of prdFeatures) {
          context += `      - "${f.title}" (status: ${f.status})\n`;
        }
      }
    }
    context += "\n";
  }

  const allTasks = db.select().from(tasks).where(eq(tasks.projectId, projectId)).all();
  const doneTasks = allTasks.filter((t) => t.status === "done");
  const inProgressTasks = allTasks.filter((t) => t.status === "in-progress");
  const pendingTasks = allTasks.filter((t) => t.status === "pending");

  if (allTasks.length > 0) {
    context += "TASK STATUS SUMMARY:\n";
    context += `  Total: ${allTasks.length} tasks\n`;
    context += `  Done: ${doneTasks.length}, In Progress: ${inProgressTasks.length}, Pending: ${pendingTasks.length}\n`;

    if (doneTasks.length > 0) {
      context += "\n  IMPLEMENTED (done tasks):\n";
      for (const t of doneTasks.slice(0, 30)) {
        context += `    ✓ ${t.title}\n`;
      }
      if (doneTasks.length > 30) context += `    ... and ${doneTasks.length - 30} more\n`;
    }
  }

  return context.trim();
}
