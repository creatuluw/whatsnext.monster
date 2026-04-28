# Task Monster — AI-Powered Task Management System

## Feature Overview

Task Monster is a self-hosted, web-based task management system designed for AI-driven development workflows. It provides a structured approach to managing software projects by parsing Product Requirement Documents (PRDs) into executable tasks with dependencies, priorities, and acceptance criteria. Unlike Taskmaster's CLI-first approach, Task Monster delivers these capabilities through an intuitive SvelteKit web interface backed by a local SQLite database via Drizzle ORM.

The application serves developers and small teams who want the power of AI-assisted task planning without relying on external cloud services. All data lives locally in SQLite, all AI calls use user-provided API keys, and the entire system runs as a single SvelteKit application. The Glacier design system provides an industrial, specification-grade aesthetic with OKLCH color tokens, Chakra Petch display font, and Figtree body font.

## Success Criteria

1. A developer can create a project, paste or upload a PRD, and receive a structured task list with dependencies, priorities, and subtasks within 60 seconds.
2. The "Next Task" feature always recommends the correct unblocked, highest-priority task based on dependency graph resolution.
3. Tags enable parallel workstreams with zero task ID conflicts — switching between tags is instant.
4. Complexity analysis scores each task 1-10 and recommends expansion for tasks scoring >= 7.
5. The application renders with the Glacier design system at every viewport width, maintaining WCAG 2.1 AA contrast ratios.
6. All data persists in local SQLite — no external database or cloud dependency required.
7. AI provider keys are stored locally and never transmitted to any third party beyond the chosen AI provider API.

## Design Goals

### Primary (Must Have)
- PRD parsing into structured tasks with AI-generated subtasks, dependencies, and priorities
- Full CRUD for tasks, subtasks, and their metadata
- Dependency graph with validation, cycle detection, and resolution
- Tag-based workstream isolation with per-tag task lists
- Complexity analysis with AI-powered scoring and expansion recommendations
- Smart "Next Task" recommendation engine
- Status workflow: pending → in-progress → review → done (with deferred/cancelled)
- Research integration for live information gathering
- Task expansion (break complex tasks into subtasks)
- Export tasks to JSON/Markdown
- AI provider configuration (multi-provider: Anthropic, OpenAI, Google, etc.)

### Secondary (Nice to Have)
- TDD workflow automation (Red → Green → Refactor cycle tracking)
- Task clustering by dependency level for parallel execution planning
- Real-time collaboration via shared SQLite (multi-user local network)
- MCP server endpoint for IDE integration
- Task templates and briefs
- Autopilot mode for automated task execution
- Git integration (auto-create branches per task)

## User Experience

A developer opens Task Monster in their browser. They see a clean dashboard showing their active projects with progress stats. They create a project, paste their PRD text, and click "Parse." The AI generates a structured task list displayed as a Kanban-style board with columns for each status. Tasks show priority badges, dependency indicators, and complexity scores.

Clicking a task opens a detail panel showing the full description, subtasks, dependencies, test strategy, and implementation details. The developer can expand complex tasks, add dependencies, reassign priorities, and move tasks between statuses via drag-and-drop. Tags appear as tabs across the top, allowing instant context switching between workstreams. A persistent sidebar shows the AI-recommended "Next Task" with one-click status transitions.

## Design Rationale

We chose SvelteKit for its server-side rendering capabilities, file-based routing, and minimal JavaScript payload — critical for a tool developers use daily. Drizzle ORM with local SQLite (via better-sqlite3 via the `npx sv create` scaffolding) eliminates external database dependencies and keeps all data portable. The Glacier design system was chosen for its industrial specification aesthetic, which aligns with the structured, engineering-focused nature of task management.

The single-process architecture (SvelteKit server + SQLite file) means zero infrastructure overhead. AI provider abstraction allows users to bring their own keys and switch models without code changes. The tag-based workstream model (vs. traditional project/folder hierarchies) reduces context switching and supports the parallel development patterns common in AI-assisted workflows.

## Constraints and Assumptions

### Technical Constraints
- Must run as a single SvelteKit application with embedded SQLite
- SQLite database file lives at `./data/task-monster.db` relative to the app root
- All AI API calls are server-side only (keys never exposed to client)
- No authentication system in v1 — single-user local application
- Must use `npx sv create` SvelteKit scaffolding with Drizzle + SQLite
- Design must follow the Glacier design system tokens (OKLCH colors, Chakra Petch, Figtree)

### Business Assumptions
- Users have at least one AI provider API key (Anthropic, OpenAI, Google, etc.)
- Users run this locally or on a private server
- Single-user mode is acceptable for v1 (team features are v2)
- PRDs are text-based (plain text or markdown)
- The application is used alongside an IDE, not as a replacement

## Functional Requirements

### FR-1: Project Management
Users can create, read, update, and delete projects. Each project has a name, description, PRD text, created/updated timestamps, and AI provider configuration. Projects serve as the top-level container for all tasks, tags, and analysis.

**Acceptance Criteria:**
- Create project with name, description, and optional PRD text
- List all projects with progress stats (% complete, task count)
- View single project with full details
- Update project details including PRD
- Delete project with confirmation (cascading delete of tasks, tags, etc.)
- Duplicate a project (clone without task status history)

### FR-2: PRD Parsing
Users can submit a PRD (paste text or upload .txt/.md file) and have it parsed into structured tasks using AI. Generated tasks include id, title, description, status (pending), dependencies, priority, details, testStrategy, and suggested subtasks.

**Acceptance Criteria:**
- Accept PRD as pasted text or file upload (.txt, .md)
- Send PRD to configured AI provider for parsing
- Generate tasks with: id, title, description, status, dependencies, priority, details, testStrategy
- Support configurable max task count (--num-tasks equivalent)
- Handle AI API errors gracefully with retry option
- Show parsing progress indicator
- Allow regeneration with different parameters

### FR-3: Task CRUD and Status Management
Users can create, read, update, and delete individual tasks and subtasks. Tasks have a defined set of statuses and support priority levels, implementation details, test strategies, and user-defined metadata.

**Acceptance Criteria:**
- Create task manually with title, description, priority, dependencies
- Update any task field including title, description, priority, details, testStrategy
- Delete task with confirmation
- Set status to: pending, in-progress, review, done, deferred, cancelled
- Status transitions follow workflow rules (e.g., can't go from cancelled to in-progress without reset)
- Subtasks inherit parent project context
- Marking parent as done auto-marks all subtasks as done
- Bulk status updates for multiple tasks
- User-defined metadata field (arbitrary JSON, preserved by AI operations)

### FR-4: Dependency Management
Users can define dependencies between tasks. The system validates the dependency graph, detects cycles, and uses it to determine task readiness and recommend next tasks.

**Acceptance Criteria:**
- Add dependency: task A depends on task B (B must complete before A)
- Remove dependency
- Validate entire dependency graph for cycles and missing references
- Auto-fix invalid dependencies (remove references to deleted tasks)
- Visual dependency graph display
- A dependency is satisfied when its task is "done" or "cancelled"
- Dependencies work across tags within the same project

### FR-5: Tag-Based Workstreams
Users can create, switch between, and manage tags (workstreams) within a project. Each tag has its own isolated task list, enabling parallel feature development without ID conflicts.

**Acceptance Criteria:**
- Create tags with name (e.g., "feature-auth", "bugfixes", "sprint-3")
- Switch active tag — all views filter to that tag's tasks
- List all tags with progress stats (task count, % complete, ready count)
- Rename tags
- Copy all tasks from one tag to another
- Delete tags (with confirmation)
- Move tasks between tags (with optional dependency pull)
- Default tag "main" created with each project
- Create tag from git branch name

### FR-6: Complexity Analysis
Users can run AI-powered complexity analysis on tasks. Each task receives a complexity score (1-10) with recommended subtask count and expansion prompts.

**Acceptance Criteria:**
- Analyze all tasks in current tag/project
- Each task scored 1-10 with justification
- Recommended subtask count based on complexity
- AI-generated expansion prompts per task
- Save complexity report to database
- Display report sorted by complexity (highest first)
- Distribution stats: low (1-3), medium (4-6), high (7-10)
- Highlight tasks above configurable threshold for expansion
- Support research-backed analysis

### FR-7: Task Expansion
Users can expand high-level tasks into detailed subtasks using AI. Expansion considers task complexity, project context, and existing subtasks.

**Acceptance Criteria:**
- Expand single task into N subtasks (configurable count)
- Expand all pending tasks above complexity threshold
- Force regeneration of existing subtasks
- Research-backed subtask generation
- Each subtask gets: id, title, description, details, testStrategy, status
- Parent task metadata preserved during expansion
- Progress indicator during expansion

### FR-8: Smart "Next Task" Engine
The system recommends the next task to work on based on dependency satisfaction, priority, and task status.

**Acceptance Criteria:**
- Find highest-priority task that is pending/in-progress
- All dependencies must be satisfied (done/cancelled)
- Tiebreak by dependency count (more dependents = higher priority)
- Tiebreak by task ID (lower first)
- Display full task details with suggested actions
- Show why other tasks are blocked (which dependencies are incomplete)
- One-click "Start Task" to set status to in-progress

### FR-9: AI Research Integration
Users can query AI providers for live research on any topic, with project context injected into the query.

**Acceptance Criteria:**
- Research query with project context (tech stack, existing code references)
- Send to configured research AI provider
- Display results in formatted view
- Attach research results to tasks/subtasks
- Research used to enhance PRD parsing, expansion, and complexity analysis

### FR-10: AI Provider Configuration
Users can configure multiple AI providers and models for different operations (main, research, fallback).

**Acceptance Criteria:**
- Configure provider API keys: Anthropic, OpenAI, Google, Perplexity, xAI, OpenRouter, Mistral, Groq, Azure OpenAI, Ollama
- Set main model, research model, fallback model independently
- Validate API keys on save
- Store keys encrypted in local config (not in database)
- Provider health check endpoint
- Token usage tracking per provider

### FR-11: Export and Reporting
Users can export task data in multiple formats for sharing and integration.

**Acceptance Criteria:**
- Export tasks as JSON (full tasks.json format)
- Export tasks as Markdown (individual or combined)
- Export complexity report as JSON
- Export filtered by tag, status, priority
- Copy individual task details to clipboard
- Generate project progress report

### FR-12: Dashboard and Visualization
Users see a comprehensive dashboard with project overview, task statistics, and visualizations.

**Acceptance Criteria:**
- Project list with progress bars
- Kanban board view with drag-and-drop status changes
- Task list view with sortable columns
- Dependency graph visualization
- Complexity distribution chart
- Activity timeline (status changes over time)
- Filter by tag, status, priority, assignee
- Search across task titles and descriptions

## Edge Cases

1. **Empty PRD**: User submits an empty or whitespace-only PRD — system should reject with clear error message.
2. **Circular Dependencies**: Tasks form a dependency cycle — system must detect and report the cycle, refuse to save.
3. **Self-Dependency**: User tries to make task depend on itself — reject with validation error.
4. **Delete Task With Dependents**: Deleting a task that others depend on — warn user and offer to auto-fix dependencies.
5. **AI Provider Rate Limit**: AI API returns 429 — queue and retry with exponential backoff, show progress.
6. **AI Provider Key Invalid**: Key fails validation — show provider-specific error, don't save.
7. **Concurrent Tag Operations**: User switches tags while AI operation is running — queue operation per tag, don't cross-contaminate.
8. **Large PRD**: PRD exceeds model token limit — chunk and merge results, or warn user to shorten.
9. **Unicode in PRD**: Non-ASCII characters in PRD — handle correctly throughout parsing and storage.
10. **Database Corruption**: SQLite file becomes corrupt — detect on startup, offer to recreate from last known good state or start fresh.
11. **Offline Mode**: No internet for AI calls — allow all non-AI operations, queue AI operations for retry.
12. **Task ID Collision on Tag Copy**: Copying a tag where task IDs already exist in destination — suggest ID remapping.
13. **Bulk Status Change with Dependencies**: Setting multiple tasks to "done" that have cross-dependencies — resolve in correct order.
14. **Maximum Subtask Depth**: Prevent deeply nested subtask structures — limit to 2 levels (task → subtask).
15. **Metadata Size Limit**: User stores very large metadata — enforce 10KB limit per task metadata field.

## Design System: Glacier Implementation Notes

The application must implement the Glacier design system as defined in `docs/design-system-glacier.html`:

### Color Tokens (OKLCH)
- Accent: `oklch(0.44 0.11 250)` (deep industrial blue)
- Surfaces: 3-tier system (surface, surface-raised, surface-sunken)
- Semantic: success (green), warning (amber), danger (red)
- Text: 3-tier hierarchy (primary, secondary, tertiary)

### Typography
- Display: Chakra Petch (headings, labels, tags) — uppercase, wide letter-spacing
- Body: Figtree (descriptions, content) — natural readability
- Mono: Courier New (IDs, measurements, technical data)

### Components Required
- Navigation bar (sticky, backdrop-blur)
- Cards (hover states, dashed borders for grouping)
- Buttons (primary, secondary, ghost, danger variants)
- Tags/Status badges (default, accent, success, warning, danger)
- Input fields (mono font, focus ring with accent-muted)
- Toggle switches (industrial feel)
- Accordion panels
- Modal dialogs
- Search-ahead select (typeahead with chips)
- Toast notifications (with progress indicators)
- Kanban columns with drag-and-drop

### Motion
- Entrance animations (slideUp with stagger delays)
- Easing: `cubic-bezier(0.16, 1, 0.3, 1)` (ease-out-expo)
- Durations: fast (120ms), base (250ms), slow (450ms)
- Grid overlay on hover (decorative technical grid)

### Spacing
- 4pt scale system (space-1 through space-24)
- Consistent use of 1px borders and dashed dividers
