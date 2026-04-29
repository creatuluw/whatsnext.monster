import {
  writeFileSync,
  mkdirSync,
  existsSync,
  renameSync,
  unlinkSync,
  rmSync,
  readdirSync,
  readFileSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { db } from "$lib/server/db";
import {
  projects,
  specs,
  tasks as tasksTable,
  projectInfo,
  dependencies as depsTable,
} from "$lib/server/db/schema";
import { eq, sql } from "drizzle-orm";
import {
  getProjectSlug,
  getSpecSlug,
  getTaskSlug,
  getProjectDir,
  getPRDDir,
  getFeatureDir,
  getOrphanTaskDir,
  getBacklogDir,
  resolveTaskPath,
  resolveSpecPath,
  type ResolvedTaskPath,
  type ResolvedSpecPath,
} from "./path-resolver";
import {
  buildProjectReadmeMd,
  buildProjectInfoMd,
  buildSpecReadmeMd,
  buildTaskMd,
  buildRootReadmeMd,
} from "./templates";

const SYNC_BASE = ".whatsnext";
const DEBOUNCE_MS = 500;

type SyncOp =
  | { type: "project"; id: number }
  | { type: "project-info"; id: number }
  | { type: "spec"; id: number }
  | { type: "task"; id: number }
  | { type: "remove-project"; slug: string }
  | { type: "remove-spec"; specId: number; projectId: number }
  | { type: "remove-task"; taskId: number; projectId: number }
  | { type: "full-sync" };

class FileSyncManager {
  private queue: SyncOp[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;

  enqueue(op: SyncOp): void {
    this.queue.push(op);
    if (!this.timer) {
      this.timer = setTimeout(() => this.flush(), DEBOUNCE_MS);
    }
  }

  private flush(): void {
    this.timer = null;
    const ops = [...this.queue];
    this.queue = [];

    const seen = new Set<string>();
    const deduped: SyncOp[] = [];
    for (let i = ops.length - 1; i >= 0; i--) {
      const key = JSON.stringify(ops[i]);
      if (!seen.has(key)) {
        seen.add(key);
        deduped.unshift(ops[i]);
      }
    }

    for (const op of deduped) {
      try {
        this.execute(op);
      } catch (e) {
        console.error(`[sync] Error executing ${op.type}:`, e);
      }
    }

    this.writeRootReadme();
    this.writeOntology();
  }

  private execute(op: SyncOp): void {
    switch (op.type) {
      case "project":
        this.executeProject(op.id);
        break;
      case "project-info":
        this.executeProjectInfo(op.id);
        break;
      case "spec":
        this.executeSpec(op.id);
        break;
      case "task":
        this.executeTask(op.id);
        break;
      case "remove-project":
        this.removeProjectDir(op.slug);
        break;
      case "remove-spec":
        this.removeSpecDir(op.specId, op.projectId);
        break;
      case "remove-task":
        this.removeTaskFile(op.taskId, op.projectId);
        break;
      case "full-sync":
        this.fullSync();
        break;
    }
  }

  syncProject(projectId: number): void {
    this.executeProject(projectId);
    this.executeProjectInfo(projectId);
    this.writeRootReadme();
    this.writeOntology();
  }

  syncSpec(specId: number): void {
    this.executeSpec(specId);
    this.writeRootReadme();
    this.writeOntology();
  }

  syncTask(taskId: number): void {
    this.executeTask(taskId);
    this.writeRootReadme();
    this.writeOntology();
  }

  removeProject(projectId: number): void {
    const slug = getProjectSlug(projectId);
    this.enqueue({ type: "remove-project", slug });
  }

  removeSpec(specId: number): void {
    const spec = db.select().from(specs).where(eq(specs.id, specId)).get();
    if (spec) {
      this.enqueue({ type: "remove-spec", specId, projectId: spec.projectId });
      this.enqueue({ type: "project", id: spec.projectId });
    }
  }

  removeTask(taskId: number): void {
    const task = db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).get();
    if (task) {
      this.enqueue({ type: "remove-task", taskId, projectId: task.projectId });
      this.enqueue({ type: "project", id: task.projectId });
    }
  }

  private executeProject(projectId: number): void {
    const slug = getProjectSlug(projectId);
    const dir = getProjectDir(slug);
    mkdirSync(dir, { recursive: true });

    const readme = buildProjectReadmeMd(projectId);
    atomicWrite(join(dir, "README.md"), readme);

    const allSpecs = db.select().from(specs).where(eq(specs.projectId, projectId)).all();
    for (const spec of allSpecs) {
      this.syncSpecDir(spec.id);
    }

    const allTasks = db.select().from(tasksTable).where(eq(tasksTable.projectId, projectId)).all();
    for (const task of allTasks) {
      this.syncTaskFile(task.id);
    }
  }

  private executeProjectInfo(projectId: number): void {
    const slug = getProjectSlug(projectId);
    const dir = getProjectDir(slug);
    mkdirSync(dir, { recursive: true });

    const content = buildProjectInfoMd(projectId);
    if (content) {
      atomicWrite(join(dir, "_info.md"), content);
    }
  }

  private executeSpec(specId: number): void {
    this.syncSpecDir(specId);

    const spec = db.select().from(specs).where(eq(specs.id, specId)).get();
    if (!spec) return;

    this.syncProjectReadme(spec.projectId);

    if (spec.parentId) {
      this.syncSpecReadme(spec.parentId);
    }
  }

  private syncSpecDir(specId: number): void {
    const resolved = resolveSpecPath(specId);
    if (!resolved) return;

    mkdirSync(resolved.dirPath, { recursive: true });
    const readme = buildSpecReadmeMd(specId);
    atomicWrite(resolved.readmePath, readme);

    const spec = db.select().from(specs).where(eq(specs.id, specId)).get();
    if (!spec) return;

    if (spec.type === "prd") {
      const allSpecs = db.select().from(specs).where(eq(specs.projectId, spec.projectId)).all();
      const features = allSpecs.filter(s => s.type === "feature" && s.parentId === specId);
      for (const f of features) {
        this.syncSpecDir(f.id);
      }
    }

    const allTasks = db.select().from(tasksTable).where(eq(tasksTable.featureId, specId)).all();
    for (const t of allTasks) {
      this.syncTaskFile(t.id);
    }
  }

  private syncSpecReadme(specId: number): void {
    const resolved = resolveSpecPath(specId);
    if (!resolved) return;
    mkdirSync(resolved.dirPath, { recursive: true });
    const readme = buildSpecReadmeMd(specId);
    atomicWrite(resolved.readmePath, readme);
  }

  private executeTask(taskId: number): void {
    this.syncTaskFile(taskId);

    const task = db.select().from(tasksTable).where(eq(tasksTable.id, taskId)).get();
    if (!task) return;

    if (task.featureId) {
      this.syncSpecReadme(task.featureId);

      const feature = db.select().from(specs).where(eq(specs.id, task.featureId)).get();
      if (feature?.parentId) {
        this.syncSpecReadme(feature.parentId);
      }
    }

    this.syncProjectReadme(task.projectId);
  }

  private syncTaskFile(taskId: number): void {
    const resolved = resolveTaskPath(taskId);
    if (!resolved) return;

    mkdirSync(resolved.containerDir, { recursive: true });
    const content = buildTaskMd(taskId);
    if (content) {
      atomicWrite(resolved.filePath, content);
    }
  }

  private syncProjectReadme(projectId: number): void {
    const slug = getProjectSlug(projectId);
    const dir = getProjectDir(slug);
    mkdirSync(dir, { recursive: true });
    const readme = buildProjectReadmeMd(projectId);
    atomicWrite(join(dir, "README.md"), readme);
  }

  private removeProjectDir(slug: string): void {
    const dir = getProjectDir(slug);
    if (existsSync(dir)) {
      try {
        rmSync(dir, { recursive: true, force: true });
      } catch {
        console.error(`[sync] Failed to remove project dir: ${dir}`);
      }
    }
  }

  private removeSpecDir(specId: number, projectId: number): void {
    const resolved = resolveSpecPath(specId);
    if (resolved && existsSync(resolved.dirPath)) {
      try {
        rmSync(resolved.dirPath, { recursive: true, force: true });
      } catch {
        console.error(`[sync] Failed to remove spec dir: ${resolved.dirPath}`);
      }
    }
    this.syncProjectReadme(projectId);
  }

  private removeTaskFile(taskId: number, projectId: number): void {
    const resolved = resolveTaskPath(taskId);
    if (resolved && existsSync(resolved.filePath)) {
      try {
        unlinkSync(resolved.filePath);
      } catch {
        console.error(`[sync] Failed to remove task file: ${resolved.filePath}`);
      }

      try {
        const files = readdirSync(resolved.containerDir);
        if (files.length === 0) {
          rmSync(resolved.containerDir, { recursive: true, force: true });
        }
      } catch {
        // ignore
      }
    }

    this.syncProjectReadme(projectId);
  }

  private writeRootReadme(): void {
    mkdirSync(SYNC_BASE, { recursive: true });
    const readme = buildRootReadmeMd();
    atomicWrite(join(SYNC_BASE, "README.md"), readme);
  }

  private writeOntology(): void {
    mkdirSync(SYNC_BASE, { recursive: true });
    const ontology = buildOntologyJson();
    atomicWrite(join(SYNC_BASE, "ontology.json"), JSON.stringify(ontology, null, 2));
  }

  fullSync(): void {
    mkdirSync(SYNC_BASE, { recursive: true });
    mkdirSync(join(SYNC_BASE, "projects"), { recursive: true });

    const allProjects = db.select().from(projects).all();
    for (const p of allProjects) {
      this.syncProject(p.id);
    }

    this.writeRootReadme();
    this.writeOntology();

    const statusFile = join(SYNC_BASE, "sync-status.json");
    const status = {
      lastFullSync: new Date().toISOString(),
      projectCount: allProjects.length,
    };
    atomicWrite(statusFile, JSON.stringify(status, null, 2));
  }

  reconcile(): void {
    console.log("[sync] Starting reconciliation...");
    this.fullSync();
    console.log("[sync] Reconciliation complete.");
  }
}

function atomicWrite(filePath: string, content: string): void {
  const tmpPath = filePath + ".tmp";
  writeFileSync(tmpPath, content, "utf-8");
  try {
    renameSync(tmpPath, filePath);
  } catch {
    writeFileSync(filePath, content, "utf-8");
    try { unlinkSync(tmpPath); } catch { /* ignore */ }
  }
}

function buildOntologyJson() {
  const allProjects = db.select().from(projects).all();

  const result = {
    version: 1,
    generatedAt: new Date().toISOString(),
    projects: allProjects.map((p) => {
      const pSlug = getProjectSlug(p.id);

      const infoRows = db.select().from(projectInfo).where(eq(projectInfo.projectId, p.id)).all();
      const pInfo = infoRows.length > 0
        ? {
            vision: infoRows[0].vision || "",
            targetUsers: infoRows[0].targetUsers || "",
            techStack: infoRows[0].techStack || "",
          }
        : null;

      const allSpecs = db.select().from(specs).where(eq(specs.projectId, p.id)).all();
      const prds = allSpecs.filter((s) => s.type === "prd");

      const allTasks = db.select().from(tasksTable).where(eq(tasksTable.projectId, p.id)).all();
      const allDeps = db.select().from(depsTable)
        .where(sql`${depsTable.taskId} IN (SELECT id FROM tasks WHERE project_id = ${p.id})`)
        .all();

      const tree = prds.map((prd) => {
        const prdSlug = getSpecSlug(prd.id);
        const features = allSpecs.filter((s) => s.type === "feature" && s.parentId === prd.id);

        return {
          id: prd.id,
          slug: prdSlug,
          title: prd.title,
          status: prd.status,
          path: `projects/${pSlug}/prds/${prdSlug}/`,
          features: features.map((f) => {
            const fSlug = getSpecSlug(f.id);
            const fTasks = allTasks.filter((t) => t.featureId === f.id);

            return {
              id: f.id,
              slug: fSlug,
              title: f.title,
              status: f.status,
              path: `projects/${pSlug}/prds/${prdSlug}/features/${fSlug}/`,
              tasks: fTasks.map((t) => ({
                id: t.id,
                taskNumber: t.taskNumber,
                slug: getTaskSlug(t.id),
                title: t.title,
                status: t.status,
                priority: t.priority,
                isBacklog: t.isBacklog,
                parentId: t.parentId,
                path: `projects/${pSlug}/prds/${prdSlug}/features/${fSlug}/tasks/${getTaskSlug(t.id)}.md`,
              })),
            };
          }),
        };
      });

      const orphanTasks = allTasks.filter((t) => !t.featureId && !t.isBacklog);
      const backlogTasks = allTasks.filter((t) => t.isBacklog);

      return {
        id: p.id,
        slug: pSlug,
        name: p.name,
        path: `projects/${pSlug}/`,
        projectInfo: pInfo,
        prds: tree,
        orphanTasks: orphanTasks.map((t) => ({
          id: t.id,
          taskNumber: t.taskNumber,
          slug: getTaskSlug(t.id),
          title: t.title,
          status: t.status,
          priority: t.priority,
          path: `projects/${pSlug}/orphan-tasks/${getTaskSlug(t.id)}.md`,
        })),
        backlogTasks: backlogTasks.map((t) => ({
          id: t.id,
          taskNumber: t.taskNumber,
          slug: getTaskSlug(t.id),
          title: t.title,
          status: t.status,
          priority: t.priority,
          path: `projects/${pSlug}/backlog/${getTaskSlug(t.id)}.md`,
        })),
        dependencies: allDeps.map((d) => ({
          taskId: d.taskId,
          dependsOnTaskId: d.dependsOnTaskId,
        })),
      };
    }),
  };

  return result;
}

export const sync = new FileSyncManager();
