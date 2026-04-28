export type TaskStatus =
  | "pending"
  | "in-progress"
  | "review"
  | "done"
  | "deferred"
  | "cancelled";
export type TaskPriority = "high" | "medium" | "low";
export type AIProviderRole = "main" | "research" | "fallback";
export type SpecType = "prd" | "feature";
export type SpecStatus = "draft" | "review" | "approved" | "broken-down";

export interface Spec {
  id: number;
  projectId: number;
  parentId: number | null;
  type: SpecType;
  title: string;
  description: string;
  content: string;
  status: SpecStatus;
  createdAt: number;
  updatedAt: number;
}

export interface Project {
  id: number;
  name: string;
  description: string;
  prdText: string;
  folderPath: string;
  createdAt: number;
  updatedAt: number;
  progress?: number;
  taskCount?: number;
}

export interface Tag {
  id: number;
  projectId: number;
  name: string;
  isDefault: boolean;
  taskCount?: number;
  progress?: number;
  readyCount?: number;
}

export interface Task {
  id: number;
  projectId: number;
  tagId: number;
  taskNumber: number;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  details: string;
  testStrategy: string;
  metadata: string;
  order: number;
  specId: number | null;
  isBacklog: boolean;
  parentId: number | null;
  createdAt: number;
  updatedAt: number;
  subtasks?: Task[];
  dependencies?: number[];
  dependents?: number[];
  complexityScore?: number;
}

export interface Dependency {
  taskId: number;
  dependsOnTaskId: number;
}

export interface ComplexityReport {
  id: number;
  taskId: number;
  score: number;
  recommendedSubtasks: number;
  expansionPrompt: string;
  analysis: string;
  createdAt: number;
}

export interface ResearchResult {
  id: number;
  taskId: number | null;
  query: string;
  results: string;
  provider: string;
  createdAt: number;
}

export interface AIProviderConfig {
  id: number;
  projectId: number | null;
  provider: string;
  apiKey: string;
  model: string;
  role: AIProviderRole;
}

export interface AICompletionRequest {
  prompt: string;
  maxTokens?: number;
  temperature?: number;
}

export interface AICompletionResponse {
  text: string;
  tokensUsed?: number;
  provider: string;
  model: string;
}

export const VALID_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
  pending: ["in-progress", "deferred", "cancelled"],
  "in-progress": ["review", "pending", "deferred", "cancelled"],
  review: ["done", "in-progress", "pending"],
  done: ["pending"],
  deferred: ["pending", "cancelled"],
  cancelled: ["pending"],
};

export const STATUS_ORDER: TaskStatus[] = [
  "pending",
  "in-progress",
  "review",
  "done",
  "deferred",
  "cancelled",
];
