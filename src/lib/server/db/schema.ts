import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description").default(""),
  prdText: text("prd_text").default(""),
  folderPath: text("folder_path").default(""),
  createdAt: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer("updated_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const tags = sqliteTable(
  "tags",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    isDefault: integer("is_default", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (table) => ({
    projectTagIdx: index("tags_project_id_idx").on(table.projectId),
  }),
);

export const tasks = sqliteTable(
  "tasks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    tagId: integer("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
    taskNumber: integer("task_number").notNull(),
    title: text("title").notNull(),
    description: text("description").default(""),
    status: text("status", {
      enum: [
        "pending",
        "in-progress",
        "review",
        "done",
        "deferred",
        "cancelled",
      ],
    })
      .notNull()
      .default("pending"),
    priority: text("priority", { enum: ["high", "medium", "low"] })
      .notNull()
      .default("medium"),
    details: text("details").default(""),
    testStrategy: text("test_strategy").default(""),
    metadata: text("metadata").default("{}"),
    order: integer("order").notNull().default(0),
    specId: integer("spec_id").references(() => specs.id, {
      onDelete: "set null",
    }),
    featureId: integer("feature_id").references(() => specs.id, {
      onDelete: "set null",
    }),
    isBacklog: integer("is_backlog", { mode: "boolean" })
      .notNull()
      .default(false),
    parentId: integer("parent_id"),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => ({
    projectTaskIdx: index("tasks_project_id_idx").on(table.projectId),
    tagTaskIdx: index("tasks_tag_id_idx").on(table.tagId),
    statusIdx: index("tasks_status_idx").on(table.status),
    featureIdx: index("tasks_feature_id_idx").on(table.featureId),
    parentIdx: index("tasks_parent_id_idx").on(table.parentId),
  }),
);

export const dependencies = sqliteTable(
  "dependencies",
  {
    taskId: integer("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    dependsOnTaskId: integer("depends_on_task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
  },
  (table) => ({
    pk: index("dependencies_pk").on(table.taskId, table.dependsOnTaskId),
    depIdx: index("dependencies_depends_on_idx").on(table.dependsOnTaskId),
  }),
);

export const complexityReports = sqliteTable(
  "complexity_reports",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    taskId: integer("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    score: integer("score").notNull(),
    recommendedSubtasks: integer("recommended_subtasks").notNull().default(0),
    expansionPrompt: text("expansion_prompt").default(""),
    analysis: text("analysis").default(""),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => ({
    taskIdx: index("complexity_reports_task_id_idx").on(table.taskId),
  }),
);

export const researchResults = sqliteTable("research_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  taskId: integer("task_id").references(() => tasks.id, {
    onDelete: "set null",
  }),
  query: text("query").notNull(),
  results: text("results").notNull(),
  provider: text("provider").notNull().default(""),
  createdAt: integer("created_at")
    .notNull()
    .default(sql`(unixepoch())`),
});

export const specs = sqliteTable(
  "specs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    parentId: integer("parent_id"),
    type: text("type", { enum: ["prd", "feature"] })
      .notNull()
      .default("prd"),
    title: text("title").notNull(),
    description: text("description").default(""),
    content: text("content").default(""),
    status: text("status", {
      enum: ["draft", "review", "approved", "broken-down"],
    })
      .notNull()
      .default("draft"),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => ({
    projectSpecIdx: index("specs_project_id_idx").on(table.projectId),
    specTypeIdx: index("specs_type_idx").on(table.type),
    parentIdx: index("specs_parent_id_idx").on(table.parentId),
  }),
);

export const projectInfo = sqliteTable(
  "project_info",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    projectId: integer("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    vision: text("vision").default(""),
    targetUsers: text("target_users").default(""),
    problemStatement: text("problem_statement").default(""),
    keyBenefits: text("key_benefits").default(""),
    techStack: text("tech_stack").default(""),
    successMetrics: text("success_metrics").default(""),
    competitors: text("competitors").default(""),
    constraints: text("constraints").default(""),
    createdAt: integer("created_at")
      .notNull()
      .default(sql`(unixepoch())`),
    updatedAt: integer("updated_at")
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (table) => ({
    projectInfoIdx: index("project_info_project_id_idx").on(table.projectId),
  }),
);

export const aiProviderConfig = sqliteTable("ai_provider_config", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id").references(() => projects.id, {
    onDelete: "cascade",
  }),
  provider: text("provider").notNull(),
  apiKey: text("api_key").notNull().default(""),
  model: text("model").notNull().default(""),
  role: text("role", { enum: ["main", "research", "fallback"] })
    .notNull()
    .default("main"),
});
