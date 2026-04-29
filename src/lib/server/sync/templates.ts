import { db } from "$lib/server/db";
import {
  projects,
  specs,
  tasks as tasksTable,
  projectInfo,
  tags,
  dependencies as depsTable,
} from "$lib/server/db/schema";
import { eq, sql } from "drizzle-orm";
import {
  getProjectSlug,
  getSpecSlug,
  getTaskSlug,
  resolveTaskDeps,
  getTaskTags,
} from "./path-resolver";

function formatDate(ts: number): string {
  return new Date(ts * 1000).toISOString();
}

function statusIcon(status: string): string {
  const icons: Record<string, string> = {
    "pending": "⏳",
    "in-progress": "🔄",
    "review": "👀",
    "done": "✅",
    "deferred": "⏸️",
    "cancelled": "❌",
    "draft": "📝",
    "approved": "✅",
    "broken-down": "📦",
  };
  return icons[status] || "•";
}

function priorityIcon(priority: string): string {
  const icons: Record<string, string> = {
    "high": "🔴",
    "medium": "🟡",
    "low": "🟢",
  };
  return icons[priority] || "⚪";
}

function formatFrontmatter(data: Record<string, unknown>): string {
  return `---\n${JSON.stringify(data, null, 2)}\n---`;
}

export function buildProjectInfoMd(projectId: number): string | null {
  const infoRows = db.select().from(projectInfo)
    .where(eq(projectInfo.projectId, projectId))
    .all();
  if (infoRows.length === 0) return null;

  const info = infoRows[0];
  const frontmatter = formatFrontmatter({
    type: "project-info",
    projectId,
    updatedAt: formatDate(info.updatedAt),
  });

  const sections: string[] = [frontmatter, "", `# Project Info`, ""];

  if (info.vision) sections.push("## Vision", "", info.vision, "");
  if (info.targetUsers) sections.push("## Target Users", "", info.targetUsers, "");
  if (info.problemStatement) sections.push("## Problem Statement", "", info.problemStatement, "");
  if (info.keyBenefits) sections.push("## Key Benefits", "", info.keyBenefits, "");
  if (info.techStack) sections.push("## Tech Stack", "", info.techStack, "");
  if (info.successMetrics) sections.push("## Success Metrics", "", info.successMetrics, "");
  if (info.competitors) sections.push("## Competitors", "", info.competitors, "");
  if (info.constraints) sections.push("## Constraints", "", info.constraints, "");

  return sections.join("\n");
}

export function buildProjectReadmeMd(projectId: number): string {
  const project = db.select().from(projects).where(eq(projects.id, projectId)).get();
  if (!project) return "";

  const allTasks = db.select().from(tasksTable).where(eq(tasksTable.projectId, projectId)).all();
  const total = allTasks.length;
  const done = allTasks.filter(t => t.status === "done" || t.status === "cancelled").length;
  const progress = total > 0 ? Math.round((done / total) * 100) : 0;
  const progressBar = buildProgressBar(progress);

  const allSpecs = db.select().from(specs).where(eq(specs.projectId, projectId)).all();
  const prds = allSpecs.filter(s => s.type === "prd");
  const features = allSpecs.filter(s => s.type === "feature");

  const projectSlug = getProjectSlug(projectId);

  const sections: string[] = [
    `# ${project.name}`,
    "",
    `> Last synced: ${new Date().toISOString()}`,
    "",
    progressBar,
    `**${done}/${total} tasks complete** (${progress}%)`,
    "",
  ];

  if (project.description) {
    sections.push("## Overview", "", project.description, "");
  }

  const statusCounts: Record<string, number> = {};
  for (const t of allTasks) {
    statusCounts[t.status] = (statusCounts[t.status] || 0) + 1;
  }
  sections.push("## Status Summary", "");
  for (const [status, count] of Object.entries(statusCounts)) {
    sections.push(`- ${statusIcon(status)} ${status}: ${count}`);
  }
  sections.push("");

  if (prds.length > 0) {
    sections.push("## PRDs", "");
    for (const prd of prds) {
      const slug = getSpecSlug(prd.id);
      const prdFeatures = features.filter(f => f.parentId === prd.id);
      const prdTasks = allTasks.filter(t =>
        prdFeatures.some(f => f.id === t.featureId),
      );
      const prdDone = prdTasks.filter(t => t.status === "done" || t.status === "cancelled").length;
      const prdTotal = prdTasks.length;
      sections.push(
        `### ${statusIcon(prd.status)} [${prd.title}](./prds/${slug}/README.md)`,
        "",
        `Status: **${prd.status}** | Features: ${prdFeatures.length} | Tasks: ${prdDone}/${prdTotal}`,
        "",
      );
    }
  }

  const orphanTasks = allTasks.filter(t => !t.featureId && !t.isBacklog);
  if (orphanTasks.length > 0) {
    sections.push("## Orphan Tasks", "");
    for (const t of orphanTasks) {
      sections.push(
        `- ${statusIcon(t.status)} ${priorityIcon(t.priority)} [${getTaskSlug(t.id)}](./orphan-tasks/${getTaskSlug(t.id)}.md) — ${t.title}`,
      );
    }
    sections.push("");
  }

  const backlogTasks = allTasks.filter(t => t.isBacklog);
  if (backlogTasks.length > 0) {
    sections.push("## Backlog", "");
    for (const t of backlogTasks) {
      sections.push(
        `- ${statusIcon(t.status)} ${priorityIcon(t.priority)} [${getTaskSlug(t.id)}](./backlog/${getTaskSlug(t.id)}.md) — ${t.title}`,
      );
    }
    sections.push("");
  }

  return sections.join("\n");
}

function buildProgressBar(percent: number): string {
  const filled = Math.round(percent / 5);
  const empty = 20 - filled;
  return `[${"█".repeat(filled)}${"░".repeat(empty)}] ${percent}%`;
}

export function buildSpecReadmeMd(specId: number): string {
  const spec = db.select().from(specs).where(eq(specs.id, specId)).get();
  if (!spec) return "";

  const projectSlug = getProjectSlug(spec.projectId);

  if (spec.type === "prd") {
    return buildPRDReadme(spec, projectSlug);
  }
  return buildFeatureReadme(spec, projectSlug);
}

function buildPRDReadme(
  spec: { id: number; projectId: number; title: string; description: string | null; content: string | null; status: string; createdAt: number; updatedAt: number },
  projectSlug: string,
): string {
  const allSpecs = db.select().from(specs).where(eq(specs.projectId, spec.projectId)).all();
  const features = allSpecs.filter(s => s.type === "feature" && s.parentId === spec.id);
  const allTasks = db.select().from(tasksTable).where(eq(tasksTable.projectId, spec.projectId)).all();

  const frontmatter = formatFrontmatter({
    type: "prd",
    id: spec.id,
    status: spec.status,
    projectId: spec.projectId,
    updatedAt: formatDate(spec.updatedAt),
  });

  const sections: string[] = [
    frontmatter,
    "",
    `# ${spec.title}`,
    "",
    `**Status:** ${statusIcon(spec.status)} ${spec.status}`,
    `> Updated: ${formatDate(spec.updatedAt)}`,
    "",
    `[← Back to Project](../../README.md)`,
    "",
  ];

  if (spec.description) {
    sections.push("## Description", "", spec.description, "");
  }

  if (spec.content) {
    sections.push("## Content", "", spec.content, "");
  }

  if (features.length > 0) {
    sections.push("## Features", "");
    for (const f of features) {
      const fSlug = getSpecSlug(f.id);
      const fTasks = allTasks.filter(t => t.featureId === f.id);
      const fDone = fTasks.filter(t => t.status === "done" || t.status === "cancelled").length;
      sections.push(
        `### ${statusIcon(f.status)} [${f.title}](./features/${fSlug}/README.md)`,
        "",
        `Status: **${f.status}** | Tasks: ${fDone}/${fTasks.length}`,
        "",
      );
      if (f.description) {
        sections.push(`> ${f.description.split("\n")[0]}`, "");
      }
    }
  }

  return sections.join("\n");
}

function buildFeatureReadme(
  spec: { id: number; projectId: number; parentId: number | null; title: string; description: string | null; content: string | null; status: string; createdAt: number; updatedAt: number },
  projectSlug: string,
): string {
  const allTasks = db.select().from(tasksTable).where(eq(tasksTable.projectId, spec.projectId)).all();
  const featureTasks = allTasks.filter(t => t.featureId === spec.id);
  const total = featureTasks.length;
  const done = featureTasks.filter(t => t.status === "done" || t.status === "cancelled").length;
  const progress = total > 0 ? Math.round((done / total) * 100) : 0;

  const frontmatter = formatFrontmatter({
    type: "feature",
    id: spec.id,
    parentId: spec.parentId,
    status: spec.status,
    projectId: spec.projectId,
    updatedAt: formatDate(spec.updatedAt),
  });

  const prdSlug = spec.parentId ? getSpecSlug(spec.parentId) : "unlinked";

  const sections: string[] = [
    frontmatter,
    "",
    `# ${spec.title}`,
    "",
    `**Status:** ${statusIcon(spec.status)} ${spec.status}`,
    `> Updated: ${formatDate(spec.updatedAt)}`,
    "",
    `[← Back to PRD](../README.md) | [← Project](../../README.md)`,
    "",
  ];

  if (spec.description) {
    sections.push("## Description", "", spec.description, "");
  }

  if (spec.content) {
    sections.push("## Content", "", spec.content, "");
  }

  if (featureTasks.length > 0) {
    sections.push("## Tasks", "");
    sections.push(buildProgressBar(progress));
    sections.push(`**${done}/${total} complete** (${progress}%)`, "");

    for (const t of featureTasks) {
      const tSlug = getTaskSlug(t.id);
      const check = t.status === "done" || t.status === "cancelled" ? "x" : " ";
      sections.push(
        `- [${check}] ${statusIcon(t.status)} ${priorityIcon(t.priority)} [${tSlug}](./tasks/${tSlug}.md) — ${t.title}`,
      );
    }
    sections.push("");
  }

  return sections.join("\n");
}

export function buildTaskMd(taskId: number): string | null {
  const task = db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).get();
  if (!task) return null;

  const { dependencies, dependents } = resolveTaskDeps(taskId);
  const taskTags = getTaskTags(taskId);
  const subtasks = db.select().from(tasksTable).where(eq(tasksTable.parentId, taskId)).all();

  const frontmatter = formatFrontmatter({
    type: "task",
    id: task.id,
    taskNumber: task.taskNumber,
    status: task.status,
    priority: task.priority,
    projectId: task.projectId,
    featureId: task.featureId,
    specId: task.specId,
    parentId: task.parentId,
    isBacklog: task.isBacklog,
    dependencies: dependencies.map(d => d.id),
    dependents: dependents.map(d => d.id),
    tags: taskTags,
    order: task.order,
    createdAt: formatDate(task.createdAt),
    updatedAt: formatDate(task.updatedAt),
  });

  const sections: string[] = [
    frontmatter,
    "",
    `# ${getTaskSlug(taskId)}: ${task.title}`,
    "",
    `**Status:** ${statusIcon(task.status)} ${task.status} | **Priority:** ${priorityIcon(task.priority)} ${task.priority}`,
  ];

  if (task.featureId) {
    const feature = db.select().from(specs).where(eq(specs.id, task.featureId)).get();
    if (feature) {
      sections.push(`**Feature:** ${feature.title}`);
    }
  }

  if (task.isBacklog) {
    sections.push("**Backlog:** Yes");
  }

  sections.push(`> Updated: ${formatDate(task.updatedAt)}`, "");

  if (task.description) {
    sections.push("## Description", "", task.description, "");
  }

  if (task.details) {
    sections.push("## Details", "", task.details, "");
  }

  if (task.testStrategy) {
    sections.push("## Test Strategy", "", task.testStrategy, "");
  }

  if (dependencies.length > 0) {
    sections.push("## Dependencies", "");
    for (const d of dependencies) {
      sections.push(`- **Depends on:** [${d.slug}](./${d.slug}.md) — ${d.title}`);
    }
    sections.push("");
  }

  if (dependents.length > 0) {
    sections.push("## Dependents (blocked by this)", "");
    for (const d of dependents) {
      sections.push(`- **Blocks:** [${d.slug}](./${d.slug}.md) — ${d.title}`);
    }
    sections.push("");
  }

  if (subtasks.length > 0) {
    sections.push("## Subtasks", "");
    for (const s of subtasks) {
      const sSlug = getTaskSlug(s.id);
      const check = s.status === "done" || s.status === "cancelled" ? "x" : " ";
      sections.push(`- [${check}] ${statusIcon(s.status)} [${sSlug}](./${sSlug}.md) — ${s.title}`);
    }
    sections.push("");
  }

  return sections.join("\n");
}

export function buildRootReadmeMd(): string {
  const allProjects = db.select().from(projects).all();

  const sections: string[] = [
    "# WhatsNext Projects",
    "",
    `> Auto-generated index. Last synced: ${new Date().toISOString()}`,
    "",
    `| Project | Tasks | Progress | PRDs | Features |`,
    `|---------|-------|----------|------|----------|`,
  ];

  for (const p of allProjects) {
    const slug = getProjectSlug(p.id);
    const taskCount = db.select({ count: sql<number>`count(*)` }).from(tasksTable)
      .where(eq(tasksTable.projectId, p.id)).get()?.count ?? 0;
    const doneCount = db.select({ count: sql<number>`count(*)` }).from(tasksTable)
      .where(sql`${tasksTable.projectId} = ${p.id} AND (${tasksTable.status} = 'done' OR ${tasksTable.status} = 'cancelled')`)
      .get()?.count ?? 0;
    const progress = taskCount > 0 ? Math.round((doneCount / taskCount) * 100) : 0;
    const prdCount = db.select({ count: sql<number>`count(*)` }).from(specs)
      .where(sql`${specs.projectId} = ${p.id} AND ${specs.type} = 'prd'`)
      .get()?.count ?? 0;
    const featureCount = db.select({ count: sql<number>`count(*)` }).from(specs)
      .where(sql`${specs.projectId} = ${p.id} AND ${specs.type} = 'feature'`)
      .get()?.count ?? 0;

    sections.push(
      `| [${p.name}](./projects/${slug}/README.md) | ${doneCount}/${taskCount} | ${progress}% | ${prdCount} | ${featureCount} |`,
    );
  }

  sections.push("");

  return sections.join("\n");
}
