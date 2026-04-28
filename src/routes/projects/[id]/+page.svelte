<script lang="ts">
	import { page } from '$app/stores';
	import Button from '$lib/components/Button.svelte';
	import Tag from '$lib/components/Tag.svelte';
	import Card from '$lib/components/Card.svelte';
	import ProgressBar from '$lib/components/ProgressBar.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import Input from '$lib/components/Input.svelte';
	import SpecEditor from '$lib/components/SpecEditor.svelte';
	import { X, ExternalLink, Layers, Plus, FileText, CheckSquare, Inbox, BarChart3 } from 'lucide-svelte';
	import type { SpecType } from '$lib/types';

	let projectId: number = $derived(Number($page.params.id));
	let project: any = $state(null);
	let tasks: any[] = $state([]);
	let tags: any[] = $state([]);
	let activeTagId: number = $state(0);
	let showTaskModal = $state(false);
	let newTaskTitle = $state('');
	let newTaskDesc = $state('');
	let newTaskPriority = $state('medium');
	let selectedTask: any = $state(null);
	let showDetail = $state(false);

	let showSpecEditor = $state(false);
	let activeSpecType: SpecType | 'task' = $state('task');

	const columns = [
		{ status: 'pending', label: 'Pending' },
		{ status: 'in-progress', label: 'In Progress' },
		{ status: 'review', label: 'Review' },
		{ status: 'done', label: 'Done' }
	];

	$effect(() => {
		loadProject();
	});

	async function loadProject() {
		const [projRes, tasksRes, tagsRes] = await Promise.all([
			fetch(`/api/projects/${projectId}`),
			fetch(`/api/projects/${projectId}/tasks?backlog=false`),
			fetch(`/api/projects/${projectId}/tags`)
		]);
		project = await projRes.json();
		tasks = await tasksRes.json();
		tags = await tagsRes.json();
		if (!activeTagId && tags.length > 0) {
			activeTagId = tags[0].id;
		}
	}

	let filteredTasks = $derived(
		activeTagId ? tasks.filter((t: any) => t.tagId === activeTagId && !t.parentId) : tasks.filter((t: any) => !t.parentId)
	);

	function getColumnTasks(status: string) {
		return filteredTasks.filter((t: any) => t.status === status);
	}

	async function changeStatus(task: any, newStatus: string) {
		await fetch(`/api/projects/${projectId}/tasks/${task.id}`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ status: newStatus })
		});
		await loadProject();
	}

	async function createTask() {
		if (!newTaskTitle.trim()) return;
		await fetch(`/api/projects/${projectId}/tasks`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				title: newTaskTitle,
				description: newTaskDesc,
				priority: newTaskPriority,
				tagId: activeTagId
			})
		});
		newTaskTitle = '';
		newTaskDesc = '';
		showTaskModal = false;
		await loadProject();
	}

	async function handleSpecSave(data: { title: string; description: string; content: string; type: SpecType | 'task'; priority: string }) {
		if (data.type === 'task') {
			await fetch(`/api/projects/${projectId}/tasks`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: data.title,
					description: data.description,
					details: data.content,
					priority: data.priority,
					tagId: activeTagId,
					isBacklog: true
				})
			});
		} else {
			await fetch(`/api/projects/${projectId}/specs`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: data.title,
					description: data.description,
					content: data.content,
					type: data.type
				})
			});
		}
		showSpecEditor = false;
		await loadProject();
	}

	function openSpecEditor(type: SpecType | 'task') {
		activeSpecType = type;
		showSpecEditor = true;
	}

	async function startDrag(e: DragEvent, task: any) {
		e.dataTransfer!.setData('text/plain', String(task.id));
	}

	async function handleDrop(e: DragEvent, newStatus: string) {
		e.preventDefault();
		const taskId = e.dataTransfer!.getData('text/plain');
		const task = tasks.find((t: any) => t.id === Number(taskId));
		if (task) await changeStatus(task, newStatus);
	}

	function openDetail(task: any) {
		selectedTask = task;
		showDetail = true;
	}

	async function updateField(field: string, value: string) {
		if (!selectedTask) return;
		await fetch(`/api/projects/${projectId}/tasks/${selectedTask.id}`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ [field]: value })
		});
	}
</script>

{#if project}
	<div class="page-header entrance">
		<div>
			<h1 class="page-title">{project.name}</h1>
			{#if project.description}
				<p class="page-desc">{project.description}</p>
			{/if}
		</div>
		<div class="header-actions">
			<div class="create-buttons">
				<button class="spec-btn prd-btn" onclick={() => window.location.href = `/projects/${projectId}/new-spec?type=prd`}>
					<FileText size={14} />
					Create PRD
				</button>
				<button class="spec-btn feature-btn" onclick={() => window.location.href = `/projects/${projectId}/new-spec?type=feature`}>
					<Layers size={14} />
					Add Feature
				</button>
				<button class="spec-btn task-btn" onclick={() => openSpecEditor('task')}>
					<CheckSquare size={14} />
					Add Task
				</button>
			</div>
			<div class="nav-buttons">
				<Button variant="ghost" onclick={() => window.location.href = `/projects/${projectId}/backlog`}>
					<Inbox size={14} />Backlog
				</Button>
				<Button variant="ghost" onclick={() => window.location.href = `/projects/${projectId}/complexity`}>
					<BarChart3 size={14} />Complexity
				</Button>
				<Button variant="ghost" onclick={() => window.location.href = `/projects/${projectId}/export`}>
					<ExternalLink size={14} />Export
				</Button>
			</div>
		</div>
	</div>

	<div class="tag-tabs">
		{#each tags as tag}
			<button
				class="tag-tab"
				class:active={activeTagId === tag.id}
				onclick={() => activeTagId = tag.id}
			>
				{tag.name}
				<span class="tag-count">{tag.taskCount || 0}</span>
			</button>
		{/each}
		<button class="tag-tab add-tag" onclick={async () => {
			const name = prompt('Tag name:');
			if (!name) return;
			await fetch(`/api/projects/${projectId}/tags`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name })
			});
			await loadProject();
		}}>+</button>
	</div>

	<div class="kanban">
		{#each columns as col}
			<div
				class="kanban-column"
				ondragover={(e) => e.preventDefault()}
				ondrop={(e) => handleDrop(e, col.status)}
			>
				<div class="column-header">
					<span class="column-title">{col.label}</span>
					<span class="column-count">{getColumnTasks(col.status).length}</span>
				</div>
				<div class="column-body">
					{#each getColumnTasks(col.status) as task}
						<div
							class="task-card"
							draggable="true"
							ondragstart={(e) => startDrag(e, task)}
							onclick={() => openDetail(task)}
						>
							<div class="task-card-header">
								<span class="task-id">#{task.taskNumber}</span>
								<Tag variant={task.priority === 'high' ? 'danger' : task.priority === 'medium' ? 'warning' : 'default'}>
									{task.priority}
								</Tag>
							</div>
							<div class="task-title">{task.title}</div>
							{#if task.dependencies && task.dependencies.length > 0}
								<div class="task-deps">↗ {task.dependencies.length} deps</div>
							{/if}
							{#if task.subtasks && task.subtasks.length > 0}
								<div class="task-subs">≡ {task.subtasks.length} subtasks</div>
							{/if}
						</div>
					{/each}
				</div>
			</div>
		{/each}
	</div>

	{#if showDetail && selectedTask}
		<div class="detail-backdrop" onclick={() => showDetail = false}>
			<div class="detail-panel" onclick={(e: MouseEvent) => e.stopPropagation()}>
				<div class="detail-header">
					<span class="detail-id">#{selectedTask.taskNumber}</span>
					<h2>{selectedTask.title}</h2>
					<button class="detail-close" onclick={() => showDetail = false}><X size={20} /></button>
				</div>
				<div class="detail-body">
					<div class="detail-field">
						<label>Description</label>
						<textarea
							value={selectedTask.description}
							onblur={(e) => { selectedTask.description = e.target.value; updateField('description', e.target.value); }}
						></textarea>
					</div>
					<div class="detail-field">
						<label>Status</label>
						<select value={selectedTask.status} onchange={(e) => { selectedTask.status = e.target.value; changeStatus(selectedTask, e.target.value); }}>
							<option value="pending">Pending</option>
							<option value="in-progress">In Progress</option>
							<option value="review">Review</option>
							<option value="done">Done</option>
							<option value="deferred">Deferred</option>
							<option value="cancelled">Cancelled</option>
						</select>
					</div>
					<div class="detail-field">
						<label>Priority</label>
						<select value={selectedTask.priority} onchange={(e) => { selectedTask.priority = e.target.value; updateField('priority', e.target.value); }}>
							<option value="high">High</option>
							<option value="medium">Medium</option>
							<option value="low">Low</option>
						</select>
					</div>
					<div class="detail-field">
						<label>Details</label>
						<textarea
							value={selectedTask.details}
							onblur={(e) => { selectedTask.details = e.target.value; updateField('details', e.target.value); }}
						></textarea>
					</div>
					<div class="detail-field">
						<label>Test Strategy</label>
						<textarea
							value={selectedTask.testStrategy}
							onblur={(e) => { selectedTask.testStrategy = e.target.value; updateField('testStrategy', e.target.value); }}
						></textarea>
					</div>
					{#if selectedTask.subtasks && selectedTask.subtasks.length > 0}
						<div class="detail-field">
							<label>Subtasks ({selectedTask.subtasks.length})</label>
							{#each selectedTask.subtasks as sub}
								<div class="subtask-item">
									<span class="subtask-id">#{sub.taskNumber}</span>
									<span class="subtask-title">{sub.title}</span>
									<Tag variant={sub.status === 'done' ? 'success' : 'default'}>{sub.status}</Tag>
								</div>
							{/each}
						</div>
					{/if}
					<div class="detail-actions">
						<Button variant="ghost" onclick={async () => {
							await fetch(`/api/projects/${projectId}/tasks/${selectedTask.id}/expand`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}) });
							await loadProject();
							showDetail = false;
						}}>Expand with AI</Button>
						<Button variant="danger" onclick={async () => {
							if (!confirm('Delete this task?')) return;
							await fetch(`/api/projects/${projectId}/tasks/${selectedTask.id}`, { method: 'DELETE' });
							showDetail = false;
							await loadProject();
						}}>Delete</Button>
					</div>
				</div>
			</div>
		</div>
	{/if}

	<SpecEditor
		open={showSpecEditor}
		{projectId}
		specType={activeSpecType}
		onclose={() => showSpecEditor = false}
		onsave={handleSpecSave}
		tagId={activeTagId}
	/>
{:else}
	<div class="loading">Loading project...</div>
{/if}

<style>
	.page-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: var(--space-6); flex-wrap: wrap; gap: var(--space-4); }
	.page-title { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--color-text); }
	.page-desc { font-size: var(--text-sm); color: var(--color-text-secondary); margin-top: var(--space-2); }
	.header-actions { display: flex; flex-direction: column; gap: var(--space-3); align-items: flex-end; }
	.create-buttons { display: flex; gap: var(--space-2); }
	.spec-btn {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-4);
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		border: 1px solid;
		border-radius: var(--radius-xs);
		cursor: pointer;
		transition: all var(--duration-fast) ease;
	}
	.prd-btn {
		background: oklch(0.55 0.18 290 / 0.1);
		color: var(--color-spec-prd);
		border-color: oklch(0.55 0.18 290 / 0.3);
	}
	.prd-btn:hover { background: oklch(0.55 0.18 290 / 0.2); border-color: var(--color-spec-prd); }
	.feature-btn {
		background: oklch(0.58 0.14 175 / 0.1);
		color: var(--color-spec-feature);
		border-color: oklch(0.58 0.14 175 / 0.3);
	}
	.feature-btn:hover { background: oklch(0.58 0.14 175 / 0.2); border-color: var(--color-spec-feature); }
	.task-btn {
		background: oklch(0.62 0.14 60 / 0.1);
		color: var(--color-spec-task);
		border-color: oklch(0.62 0.14 60 / 0.3);
	}
	.task-btn:hover { background: oklch(0.62 0.14 60 / 0.2); border-color: var(--color-spec-task); }
	.nav-buttons { display: flex; gap: var(--space-2); flex-wrap: wrap; }
	.tag-tabs { display: flex; gap: 2px; margin-bottom: var(--space-6); border-bottom: 1px solid var(--color-border); padding-bottom: -1px; }
	.tag-tab {
		font-family: var(--font-display); font-size: var(--text-xs); font-weight: 600;
		letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-text-secondary);
		padding: var(--space-2) var(--space-4); border: 1px solid transparent;
		border-bottom: none; background: none; cursor: pointer;
		transition: color var(--duration-fast) ease, background var(--duration-fast) ease;
		display: flex; align-items: center; gap: var(--space-2);
	}
	.tag-tab:hover { color: var(--color-accent); }
	.tag-tab.active { color: var(--color-accent); border-color: var(--color-border); border-bottom-color: var(--color-surface); background: var(--color-surface); margin-bottom: -1px; }
	.tag-count {
		font-family: var(--font-mono); font-size: 9px; background: var(--color-surface-sunken);
		padding: 1px 4px; border-radius: var(--radius-xs);
	}
	.add-tag { color: var(--color-text-tertiary); font-size: var(--text-sm); }
	.kanban { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-4); min-height: 400px; }
	@media (max-width: 768px) { .kanban { grid-template-columns: 1fr 1fr; } }
	@media (max-width: 480px) { .kanban { grid-template-columns: 1fr; } }
	.kanban-column { background: var(--color-surface-sunken); border-radius: var(--radius-sm); display: flex; flex-direction: column; }
	.column-header {
		display: flex; justify-content: space-between; align-items: center;
		padding: var(--space-3) var(--space-4); border-bottom: 1px solid var(--color-border);
	}
	.column-title { font-family: var(--font-display); font-size: var(--text-xs); font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-secondary); }
	.column-count { font-family: var(--font-mono); font-size: var(--text-xs); color: var(--color-text-tertiary); }
	.column-body { padding: var(--space-2); display: flex; flex-direction: column; gap: var(--space-2); flex: 1; }
	.task-card {
		background: var(--color-surface); border: 1px solid var(--color-border);
		padding: var(--space-3); cursor: grab; transition: box-shadow var(--duration-fast) ease, border-color var(--duration-fast) ease;
		border-radius: var(--radius-xs);
	}
	.task-card:hover { box-shadow: var(--shadow-sm); border-color: var(--color-border-strong); }
	.task-card-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-2); }
	.task-id { font-family: var(--font-mono); font-size: 9px; color: var(--color-text-tertiary); letter-spacing: 0.06em; }
	.task-title { font-size: var(--text-sm); font-weight: 500; color: var(--color-text); }
	.task-deps, .task-subs { font-family: var(--font-mono); font-size: 9px; color: var(--color-text-tertiary); margin-top: var(--space-2); }
	.detail-backdrop {
		position: fixed; inset: 0; background: oklch(0.14 0.01 250 / 0.4);
		z-index: 200; display: flex; justify-content: flex-end;
	}
	.detail-panel {
		width: 500px; max-width: 90vw; background: var(--color-surface);
		border-left: 1px solid var(--color-border); overflow-y: auto;
		padding: var(--space-6);
	}
	.detail-header { display: flex; align-items: center; gap: var(--space-3); margin-bottom: var(--space-6); }
	.detail-id { font-family: var(--font-mono); font-size: var(--text-xs); color: var(--color-accent); }
	.detail-header h2 { flex: 1; font-family: var(--font-display); font-size: var(--text-md); font-weight: 600; text-transform: uppercase; letter-spacing: 0.02em; }
	.detail-close { background: none; border: none; font-size: 20px; cursor: pointer; color: var(--color-text-tertiary); }
	.detail-close:hover { color: var(--color-text); }
	.detail-body { display: flex; flex-direction: column; gap: var(--space-4); }
	.detail-field { display: flex; flex-direction: column; gap: var(--space-1); }
	.detail-field label { font-family: var(--font-display); font-size: var(--text-xs); font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-secondary); }
	.detail-field textarea, .detail-field select {
		padding: var(--space-2) var(--space-3); border: 1px solid var(--color-border);
		font-family: var(--font-body); font-size: var(--text-sm); color: var(--color-text);
		background: var(--color-surface); border-radius: var(--radius-xs); min-height: 60px; resize: vertical;
	}
	.detail-field select { min-height: auto; }
	.detail-field textarea:focus, .detail-field select:focus { outline: none; border-color: var(--color-accent); }
	.subtask-item { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-2) 0; border-bottom: 1px dashed var(--color-border); }
	.subtask-id { font-family: var(--font-mono); font-size: 9px; color: var(--color-text-tertiary); }
	.subtask-title { flex: 1; font-size: var(--text-sm); color: var(--color-text); }
	.detail-actions { display: flex; gap: var(--space-2); margin-top: var(--space-4); padding-top: var(--space-4); border-top: 1px solid var(--color-border); }
	.loading { text-align: center; padding: var(--space-16); font-family: var(--font-mono); color: var(--color-text-tertiary); }
</style>
