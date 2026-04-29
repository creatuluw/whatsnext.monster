import { sync } from "./file-sync";

export function afterProjectCreate(projectId: number): void {
  sync.syncProject(projectId);
}

export function afterProjectUpdate(projectId: number): void {
  sync.syncProject(projectId);
}

export function afterProjectDelete(projectId: number): void {
  sync.removeProject(projectId);
}

export function afterProjectInfoChange(projectId: number): void {
  sync.syncProject(projectId);
}

export function afterSpecCreate(specId: number): void {
  sync.syncSpec(specId);
}

export function afterSpecUpdate(specId: number): void {
  sync.syncSpec(specId);
}

export function afterSpecDelete(specId: number): void {
  sync.removeSpec(specId);
}

export function afterTaskCreate(taskId: number): void {
  sync.syncTask(taskId);
}

export function afterTaskUpdate(taskId: number): void {
  sync.syncTask(taskId);
}

export function afterTaskDelete(taskId: number, projectId: number): void {
  sync.removeTask(taskId);
}

export function afterDependencyChange(projectId: number): void {
  sync.syncProject(projectId);
}

export function afterBulkStatusChange(projectId: number, taskIds: number[]): void {
  for (const id of taskIds) {
    sync.syncTask(id);
  }
}

export function afterExpand(taskId: number, parentTaskId: number): void {
  sync.syncTask(parentTaskId);
  sync.syncTask(taskId);
}

export function afterBreakdown(specId: number): void {
  sync.syncSpec(specId);
}
