import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const DB_PATH = "./data/whatsnext.monster.db";

mkdirSync(dirname(DB_PATH), { recursive: true });

const sqlite = new Database(DB_PATH);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite, { schema });

export function initDatabase() {
  sqlite.exec(`
		CREATE TABLE IF NOT EXISTS projects (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			description TEXT DEFAULT '',
			prd_text TEXT DEFAULT '',
			folder_path TEXT DEFAULT '',
			created_at INTEGER NOT NULL DEFAULT (unixepoch()),
			updated_at INTEGER NOT NULL DEFAULT (unixepoch())
		);

		CREATE TABLE IF NOT EXISTS tags (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
			name TEXT NOT NULL,
			is_default INTEGER NOT NULL DEFAULT 0
		);
		CREATE INDEX IF NOT EXISTS tags_project_id_idx ON tags(project_id);

		CREATE TABLE IF NOT EXISTS tasks (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
			tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
			task_number INTEGER NOT NULL,
			title TEXT NOT NULL,
			description TEXT DEFAULT '',
			status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','in-progress','review','done','deferred','cancelled')),
			priority TEXT NOT NULL DEFAULT 'medium' CHECK(priority IN ('high','medium','low')),
			details TEXT DEFAULT '',
			test_strategy TEXT DEFAULT '',
			metadata TEXT DEFAULT '{}',
			"order" INTEGER NOT NULL DEFAULT 0,
			parent_id INTEGER,
			created_at INTEGER NOT NULL DEFAULT (unixepoch()),
			updated_at INTEGER NOT NULL DEFAULT (unixepoch())
		);
		CREATE INDEX IF NOT EXISTS tasks_project_id_idx ON tasks(project_id);
		CREATE INDEX IF NOT EXISTS tasks_tag_id_idx ON tasks(tag_id);
		CREATE INDEX IF NOT EXISTS tasks_status_idx ON tasks(status);
		CREATE INDEX IF NOT EXISTS tasks_parent_id_idx ON tasks(parent_id);

		CREATE TABLE IF NOT EXISTS dependencies (
			task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
			depends_on_task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
			PRIMARY KEY (task_id, depends_on_task_id)
		);
		CREATE INDEX IF NOT EXISTS dependencies_depends_on_idx ON dependencies(depends_on_task_id);

		CREATE TABLE IF NOT EXISTS complexity_reports (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
			score INTEGER NOT NULL,
			recommended_subtasks INTEGER NOT NULL DEFAULT 0,
			expansion_prompt TEXT DEFAULT '',
			analysis TEXT DEFAULT '',
			created_at INTEGER NOT NULL DEFAULT (unixepoch())
		);
		CREATE INDEX IF NOT EXISTS complexity_reports_task_id_idx ON complexity_reports(task_id);

		CREATE TABLE IF NOT EXISTS research_results (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
			query TEXT NOT NULL,
			results TEXT NOT NULL,
			provider TEXT NOT NULL DEFAULT '',
			created_at INTEGER NOT NULL DEFAULT (unixepoch())
		);

		CREATE TABLE IF NOT EXISTS ai_provider_config (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
			provider TEXT NOT NULL,
			api_key TEXT NOT NULL DEFAULT '',
			model TEXT NOT NULL DEFAULT '',
			role TEXT NOT NULL DEFAULT 'main' CHECK(role IN ('main','research','fallback'))
		);

		CREATE TABLE IF NOT EXISTS specs (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
			parent_id INTEGER,
			type TEXT NOT NULL DEFAULT 'prd' CHECK(type IN ('prd','feature')),
			title TEXT NOT NULL,
			description TEXT DEFAULT '',
			content TEXT DEFAULT '',
			status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','review','approved','broken-down')),
			created_at INTEGER NOT NULL DEFAULT (unixepoch()),
			updated_at INTEGER NOT NULL DEFAULT (unixepoch())
		);
		CREATE INDEX IF NOT EXISTS specs_project_id_idx ON specs(project_id);
		CREATE INDEX IF NOT EXISTS specs_type_idx ON specs(type);

		CREATE TABLE IF NOT EXISTS project_info (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
			vision TEXT DEFAULT '',
			target_users TEXT DEFAULT '',
			problem_statement TEXT DEFAULT '',
			key_benefits TEXT DEFAULT '',
			tech_stack TEXT DEFAULT '',
			success_metrics TEXT DEFAULT '',
			competitors TEXT DEFAULT '',
			constraints TEXT DEFAULT '',
			created_at INTEGER NOT NULL DEFAULT (unixepoch()),
			updated_at INTEGER NOT NULL DEFAULT (unixepoch())
		);
		CREATE INDEX IF NOT EXISTS project_info_project_id_idx ON project_info(project_id);
	`);

  const existing = sqlite.prepare("PRAGMA table_info(projects)").all() as {
    name: string;
  }[];
  const colNames = existing.map((c) => c.name);
  if (!colNames.includes("folder_path")) {
    sqlite.exec(`ALTER TABLE projects ADD COLUMN folder_path TEXT DEFAULT ''`);
  }

  const specCols = sqlite.prepare("PRAGMA table_info(specs)").all() as {
    name: string;
  }[];
  const specColNames = specCols.map((c) => c.name);
  if (!specColNames.includes("parent_id")) {
    sqlite.exec(`ALTER TABLE specs ADD COLUMN parent_id INTEGER`);
    sqlite.exec(
      `CREATE INDEX IF NOT EXISTS specs_parent_id_idx ON specs(parent_id)`,
    );
  }

  const taskCols = sqlite.prepare("PRAGMA table_info(tasks)").all() as {
    name: string;
  }[];
  const taskColNames = taskCols.map((c) => c.name);
  if (!taskColNames.includes("spec_id")) {
    sqlite.exec(
      `ALTER TABLE tasks ADD COLUMN spec_id INTEGER REFERENCES specs(id) ON DELETE SET NULL`,
    );
  }
  if (!taskColNames.includes("is_backlog")) {
    sqlite.exec(
      `ALTER TABLE tasks ADD COLUMN is_backlog INTEGER NOT NULL DEFAULT 0`,
    );
  }
  if (!taskColNames.includes("feature_id")) {
    sqlite.exec(
      `ALTER TABLE tasks ADD COLUMN feature_id INTEGER REFERENCES specs(id) ON DELETE SET NULL`,
    );
    sqlite.exec(
      `CREATE INDEX IF NOT EXISTS tasks_feature_id_idx ON tasks(feature_id)`,
    );
  }
}

initDatabase();
