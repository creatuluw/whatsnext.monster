import { join } from "node:path";
import { db } from "$lib/server/db";
import {
  projects,
  specs,
  tasks as tasksTable,
  tags,
  dependencies as depsTable,
} from "$lib/server/db/schema";
import { eq, sql } from "drizzle-orm";

const SYNC_BASE = ".whatsnext";
const PROJECTS_DIR = "projects";

export function slugify(text: string, maxLen = 40): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, maxLen) || "untitled"
  );
}

function padTaskNumber(n: number): string {
  return String(n).padStart(3, "0");
}

export function getProjectSlug(projectId: number): string {
  const project = db.select().from(projects).where(eq(projects.id, projectId)).get();
  if (!project) return `project-${projectId}`;
  return slugify(project.name) || `project-${projectId}`;
}

export function getSpecSlug(specId: number): string {
  const spec = db.select().from(specs).where(eq(specs.id, specId)).get();
  if (!spec) return `spec-${specId}`;
  return slugify(spec.title) || `spec-${specId}`;
}

export function getTaskSlug(taskId: number): string {
  const task = db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).get();
  if (!task) return `T${padTaskNumber(0)}-unknown`;
  return `T${padTaskNumber(task.taskNumber)}-${slugify(task.title, 30)}`;
}

export function getSyncBasePath(): string {
  return SYNC_BASE;
}

export function getProjectDir(projectSlug: string): string {
  return join(SYNC_BASE, PROJECTS_DIR, projectSlug);
}

export function getPRDDir(projectSlug: string, prdSlug: string): string {
  return join(SYNC_BASE, PROJECTS_DIR, projectSlug, "prds", prdSlug);
}

export function getFeatureDir(projectSlug: string, prdSlug: string, featureSlug: string): string {
  return join(SYNC_BASE, PROJECTS_DIR, projectSlug, "prds", prdSlug, "features", featureSlug);
}

export function getOrphanTaskDir(projectSlug: string): string {
  return join(SYNC_BASE, PROJECTS_DIR, projectSlug, "orphan-tasks");
}

export function getBacklogDir(projectSlug: string): string {
  return join(SYNC_BASE, PROJECTS_DIR, projectSlug, "backlog");
}

export interface ResolvedTaskPath {
  filePath: string;
  projectSlug: string;
  containerDir: string;
  prdSlug?: string;
  featureSlug?: string;
}

export function resolveTaskPath(taskId: number): ResolvedTaskPath | null {
  const task = db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).get();
  if (!task) return null;

  const projectSlug = getProjectSlug(task.projectId);
  const taskSlug = getTaskSlug(taskId);

  if (task.isBacklog) {
    return {
      filePath: join(getBacklogDir(projectSlug), `${taskSlug}.md`),
      projectSlug,
      containerDir: getBacklogDir(projectSlug),
    };
  }

  if (task.featureId) {
    const feature = db.select().from(specs).where(eq(specs.id, task.featureId)).get();
    if (feature) {
      const prdSlug = feature.parentId ? getSpecSlug(feature.parentId) : "unlinked";
      const featureSlug = getSpecSlug(feature.id);
      const tasksDir = join(getFeatureDir(projectSlug, prdSlug, featureSlug), "tasks");
      return {
        filePath: join(tasksDir, `${taskSlug}.md`),
        projectSlug,
        containerDir: tasksDir,
        prdSlug,
        featureSlug,
      };
    }
  }

  return {
    filePath: join(getOrphanTaskDir(projectSlug), `${taskSlug}.md`),
    projectSlug,
    containerDir: getOrphanTaskDir(projectSlug),
  };
}

export interface ResolvedSpecPath {
  dirPath: string;
  readmePath: string;
  projectSlug: string;
  prdSlug?: string;
}

export function resolveSpecPath(specId: number): ResolvedSpecPath | null {
  const spec = db.select().from(specs).where(eq(specs.id, specId)).get();
  if (!spec) return null;

  const projectSlug = getProjectSlug(spec.projectId);
  const specSlug = getSpecSlug(specId);

  if (spec.type === "prd") {
    const dir = getPRDDir(projectSlug, specSlug);
    return { dirPath: dir, readmePath: join(dir, "README.md"), projectSlug };
  }

  const prdSlug = spec.parentId ? getSpecSlug(spec.parentId) : "unlinked";
  const dir = getFeatureDir(projectSlug, prdSlug, specSlug);
  return { dirPath: dir, readmePath: join(dir, "README.md"), projectSlug, prdSlug };
}

export function resolveTaskDeps(taskId: number): {
  dependencies: Array<{ id: number; title: string; taskNumber: number; slug: string }>;
  dependents: Array<{ id: number; title: string; taskNumber: number; slug: string }>;
} {
  const allDeps = db.select().from(depsTable)
    .where(sql`${depsTable.taskId} = ${taskId} OR ${depsTable.dependsOnTaskId} = ${taskId}`)
    .all();

  const depIds = allDeps.filter(d => d.taskId === taskId).map(d => d.dependsOnTaskId);
  const dependentIds = allDeps.filter(d => d.dependsOnTaskId === taskId).map(d => d.taskId);

  const buildInfo = (id: number) => {
    const t = db.select().from(tasksTable).where(eq(tasksTable.id, id)).get();
    if (!t) return null;
    return { id, title: t.title, taskNumber: t.taskNumber, slug: getTaskSlug(id) };
  };

  return {
    dependencies: depIds.map(buildInfo).filter(Boolean) as typeof buildInfo extends (...args: any) => infer R | null ? NonNullable<R>[] : never,
    dependents: dependentIds.map(buildInfo).filter(Boolean) as typeof buildInfo extends (...args: any) => infer R | null ? NonNullable<R>[] : never,
  };
}

export function getTaskTags(taskId: number): string[] {
  const task = db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).get();
  if (!task) return [];
  const tag = db.select().from(tags).where(eq(tags.id, task.tagId)).get();
  return tag ? [tag.name] : [];
}
