import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { db } from "$lib/server/db";
import { specs, tasks, projects } from "$lib/server/db/schema";
import { eq } from "drizzle-orm";

function slugify(text: string, maxLen = 40): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, maxLen) || "untitled"
  );
}

function formatDate(timestamp: number): string {
  const d = new Date(timestamp * 1000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function ensureSpecsDir(projectId: number): string {
  const project = db
    .select()
    .from(projects)
    .where(eq(projects.id, projectId))
    .get();
  const baseDir = project?.folderPath || process.cwd();
  const specsDir = join(baseDir, ".whatsnext.monster", "specs");
  if (!existsSync(specsDir)) {
    mkdirSync(specsDir, { recursive: true });
  }
  return specsDir;
}

type SpecType = "prd" | "feature" | "task";

function getFileName(
  id: number,
  type: SpecType,
  createdAt: number,
  title: string,
): string {
  const slug = slugify(title);
  const date = formatDate(createdAt);
  return `${id}-${type}-${date}-${slug}.md`;
}

function buildSpecMarkdown(
  spec: {
    id: number;
    type: string;
    title: string;
    description: string | null;
    content: string | null;
    createdAt: number;
    parentId: number | null;
  },
  type: SpecType,
  parentInfo?: { type: SpecType; id: number; title: string } | null,
): string {
  const lines: string[] = [];
  lines.push(`# ${spec.title}`);
  lines.push("");
  lines.push(`- **ID**: ${spec.id}`);
  lines.push(`- **Type**: ${type}`);
  if (parentInfo) {
    lines.push(
      `- **Parent**: ${parentInfo.type.toUpperCase()} #${parentInfo.id} - ${parentInfo.title}`,
    );
  }
  lines.push(`- **Created**: ${formatDate(spec.createdAt)}`);
  lines.push("");

  if (spec.description) {
    lines.push("## Description");
    lines.push("");
    lines.push(spec.description);
    lines.push("");
  }

  if (spec.content) {
    lines.push("## Content");
    lines.push("");
    lines.push(spec.content);
    lines.push("");
  }

  return lines.join("\n");
}

function buildTaskMarkdown(
  task: {
    id: number;
    taskNumber: number;
    title: string;
    description: string | null;
    status: string;
    priority: string;
    details: string | null;
    testStrategy: string | null;
    createdAt: number;
  },
  parentSpec?: { id: number; type: string; title: string } | null,
): string {
  const lines: string[] = [];
  lines.push(`# ${task.title}`);
  lines.push("");
  lines.push(`- **ID**: ${task.id}`);
  lines.push(`- **Type**: task`);
  lines.push(`- **Task Number**: #${task.taskNumber}`);
  lines.push(`- **Status**: ${task.status}`);
  lines.push(`- **Priority**: ${task.priority}`);
  if (parentSpec) {
    lines.push(
      `- **Parent Feature**: ${parentSpec.type.toUpperCase()} #${parentSpec.id} - ${parentSpec.title}`,
    );
  }
  lines.push(`- **Created**: ${formatDate(task.createdAt)}`);
  lines.push("");

  if (task.description) {
    lines.push("## Description");
    lines.push("");
    lines.push(task.description);
    lines.push("");
  }

  if (task.details) {
    lines.push("## Details");
    lines.push("");
    lines.push(task.details);
    lines.push("");
  }

  if (task.testStrategy) {
    lines.push("## Test Strategy");
    lines.push("");
    lines.push(task.testStrategy);
    lines.push("");
  }

  return lines.join("\n");
}

export function writeSpecMarkdown(specId: number): void {
  const spec = db.select().from(specs).where(eq(specs.id, specId)).get();
  if (!spec) return;

  const type = spec.type as SpecType;
  let parentInfo: { type: SpecType; id: number; title: string } | null = null;
  if (spec.parentId) {
    const parent = db
      .select()
      .from(specs)
      .where(eq(specs.id, spec.parentId))
      .get();
    if (parent) {
      parentInfo = {
        type: parent.type as SpecType,
        id: parent.id,
        title: parent.title,
      };
    }
  }

  const dir = ensureSpecsDir(spec.projectId);
  const fileName = getFileName(spec.id, type, spec.createdAt, spec.title);
  const md = buildSpecMarkdown(spec, type, parentInfo);
  writeFileSync(join(dir, fileName), md, "utf-8");
}

export function writeTaskMarkdown(taskId: number): void {
  const task = db.select().from(tasks).where(eq(tasks.id, taskId)).get();
  if (!task) return;

  let parentSpec: { id: number; type: string; title: string } | null = null;
  if (task.specId) {
    const spec = db.select().from(specs).where(eq(specs.id, task.specId)).get();
    if (spec) {
      parentSpec = { id: spec.id, type: spec.type, title: spec.title };
    }
  }

  const dir = ensureSpecsDir(task.projectId);
  const fileName = getFileName(task.id, "task", task.createdAt, task.title);
  const md = buildTaskMarkdown(task, parentSpec);
  writeFileSync(join(dir, fileName), md, "utf-8");
}

export function ensureParentSpecForFeature(
  projectId: number,
  parentId: number | null | undefined,
): number | null {
  if (parentId) return parentId;

  const existingPrd = db
    .select()
    .from(specs)
    .where(eq(specs.projectId, projectId))
    .all()
    .find((s) => s.type === "prd");

  if (existingPrd) return existingPrd.id;

  const now = Math.floor(Date.now() / 1000);
  const result = db
    .insert(specs)
    .values({
      projectId,
      parentId: null,
      type: "prd",
      title: "Auto-generated PRD",
      description:
        "This PRD was auto-created because a feature was created without a parent PRD. Please update this document with the project requirements.",
      content: "",
      status: "draft",
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const prdId = Number(result.lastInsertRowid);
  writeSpecMarkdown(prdId);
  return prdId;
}

export function ensureParentSpecForTask(
  projectId: number,
  specId: number | null | undefined,
): number {
  if (specId) {
    const spec = db.select().from(specs).where(eq(specs.id, specId)).get();
    if (spec && spec.type === "feature") return specId;
  }

  const existingFeature = db
    .select()
    .from(specs)
    .where(eq(specs.projectId, projectId))
    .all()
    .find((s) => s.type === "feature");

  if (existingFeature) return existingFeature.id;

  const prdId = ensureParentSpecForFeature(projectId, null);
  const now = Math.floor(Date.now() / 1000);
  const result = db
    .insert(specs)
    .values({
      projectId,
      parentId: prdId,
      type: "feature",
      title: "Auto-generated Feature",
      description:
        "This feature was auto-created because a task was created without a parent feature. Please update this document with feature requirements.",
      content: "",
      status: "draft",
      createdAt: now,
      updatedAt: now,
    })
    .run();

  const featureId = Number(result.lastInsertRowid);
  writeSpecMarkdown(featureId);
  return featureId;
}
