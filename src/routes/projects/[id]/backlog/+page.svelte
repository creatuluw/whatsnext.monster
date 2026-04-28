<script lang="ts">
	import { page } from '$app/stores';
	import Button from '$lib/components/Button.svelte';
	import Tag from '$lib/components/Tag.svelte';
	import { ArrowRight, Zap, FileText, Layers, CheckSquare, ChevronDown, ChevronUp } from 'lucide-svelte';

	let projectId = $derived(Number($page.params.id));
	let project: any = $state(null);
	let backlogTasks: any[] = $state([]);
	let specs: any[] = $state([]);
	let selectedTasks: Set<number> = $state(new Set());
	let promoting = $state(false);
	let expandedSpecs: Set<number> = $state(new Set());

	$effect(() => {
		loadData();
	});

	async function loadData() {
		const [projRes, tasksRes, specsRes] = await Promise.all([
			fetch(`/api/projects/${projectId}`),
			fetch(`/api/projects/${projectId}/tasks?backlog=true`),
			fetch(`/api/projects/${projectId}/specs`)
		]);
		project = await projRes.json();
		backlogTasks = await tasksRes.json();
		specs = await specsRes.json();
	}

	function topologicalSort(tasks: any[]): any[] {
		const taskMap = new Map(tasks.map((t: any) => [t.id, t]));
		const visited = new Set<number>();
		const result: any[] = [];

		function visit(task: any) {
			if (visited.has(task.id)) return;
			visited.add(task.id);
			if (task.dependencies && task.dependencies.length > 0) {
				for (const depId of task.dependencies) {
					const dep = taskMap.get(depId);
					if (dep) visit(dep);
				}
			}
			result.push(task);
		}

		tasks.filter((t: any) => !t.parentId).forEach(visit);
		const remaining = tasks.filter((t: any) => t.parentId && !result.find(r => r.id === t.id));
		return [...result, ...remaining];
	}

	let sortedTasks = $derived(topologicalSort(backlogTasks));

	let standaloneTasks = $derived(sortedTasks.filter((t: any) => !t.specId));
	let specGroups = $derived(
		specs.map((spec: any) => ({
			spec,
			tasks: sortedTasks.filter((t: any) => t.specId === spec.id)
		})).filter((g: any) => g.tasks.length > 0)
	);

	function toggleTask(id: number) {
		const next = new Set(selectedTasks);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		selectedTasks = next;
	}

	function selectAll(groupTasks: any[]) {
		const next = new Set(selectedTasks);
		const allSelected = groupTasks.every((t: any) => next.has(t.id));
		for (const t of groupTasks) {
			if (allSelected) next.delete(t.id);
			else next.add(t.id);
		}
		selectedTasks = next;
	}

	async function promoteSelected() {
		if (selectedTasks.size === 0) return;
		promoting = true;
		await fetch(`/api/projects/${projectId}/tasks/promote`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ taskIds: [...selectedTasks] })
		});
		selectedTasks = new Set();
		promoting = false;
		await loadData();
	}

	async function promoteSingle(taskId: number) {
		await fetch(`/api/projects/${projectId}/tasks/promote`, {
			method: 'PATCH',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ taskId })
		});
		await loadData();
	}

	async function breakDownSpec(specId: number) {
		await fetch(`/api/projects/${projectId}/specs/${specId}/breakdown`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ numTasks: 10 })
		});
		await loadData();
	}

	function getDepDepth(task: any): number {
		if (!task.dependencies || task.dependencies.length === 0) return 0;
		return task.dependencies.length;
	}

	function getSpecIcon(type: string) {
		if (type === 'prd') return FileText;
		if (type === 'feature') return Layers;
		return CheckSquare;
	}
</script>

{#if project}
	<div class="page-header entrance">
		<div class="page-header-left">
			<h1 class="page-title">Backlog</h1>
			<span class="backlog-count">{backlogTasks.filter((t: any) => !t.parentId).length} items</span>
		</div>
		<div class="header-actions">
			{#if selectedTasks.size > 0}
				<Button onclick={promoteSelected} disabled={promoting}>
					<ArrowRight size={14} />
					Promote {selectedTasks.size} to Board
				</Button>
			{/if}
		</div>
	</div>

	<div class="backlog-content entrance entrance-d1">
		<div class="backlog-main">
			{#if specGroups.length === 0 && standaloneTasks.length === 0}
				<div class="empty-state">
					<p class="empty-msg">No items in backlog.</p>
					<p class="empty-hint">Create a PRD or Feature to break down into tasks, or add tasks directly.</p>
				</div>
			{/if}

			{#each specGroups as { spec, tasks: groupTasks }}
				<div class="spec-group">
					<div class="spec-group-header" onclick={() => {
						const next = new Set(expandedSpecs);
						if (next.has(spec.id)) next.delete(spec.id);
						else next.add(spec.id);
						expandedSpecs = next;
					}}>
						<div class="spec-group-info">
							{#if expandedSpecs.has(spec.id)}
								<ChevronUp size={14} />
							{:else}
								<ChevronDown size={14} />
							{/if}
							<svelte:component this={getSpecIcon(spec.type)} size={14} class="spec-icon {spec.type}" />
							<span class="spec-group-title">{spec.title}</span>
							<Tag variant={spec.type === 'prd' ? 'accent' : 'default'}>{spec.type.toUpperCase()}</Tag>
							<span class="spec-group-status">{spec.status}</span>
							<span class="spec-group-count">{groupTasks.length} tasks</span>
						</div>
						<div class="spec-group-actions">
							{#if spec.status !== 'broken-down'}
								<button class="breakdown-btn" onclick={(e: MouseEvent) => { e.stopPropagation(); breakDownSpec(spec.id); }}>
									<Zap size={12} /> Break Down
								</button>
							{/if}
							<button class="select-all-btn" onclick={(e: MouseEvent) => { e.stopPropagation(); selectAll(groupTasks); }}>
								{groupTasks.every((t: any) => selectedTasks.has(t.id)) ? 'Deselect All' : 'Select All'}
							</button>
						</div>
					</div>
					{#if expandedSpecs.has(spec.id)}
						<div class="spec-group-tasks">
							{#each groupTasks as task, i}
								{@const depth = getDepDepth(task)}
								<div class="backlog-task" style="padding-left: calc(var(--space-4) + {depth * 16}px);">
									<label class="task-check">
										<input type="checkbox" checked={selectedTasks.has(task.id)} onchange={() => toggleTask(task.id)} />
									</label>
									<span class="task-order">{i + 1}</span>
									<span class="task-id">#{task.taskNumber}</span>
									<span class="task-title">{task.title}</span>
									<Tag variant={task.priority === 'high' ? 'danger' : task.priority === 'medium' ? 'warning' : 'default'}>
										{task.priority}
									</Tag>
									{#if task.dependencies && task.dependencies.length > 0}
										<span class="task-deps">↗ {task.dependencies.length}</span>
									{/if}
									<button class="promote-btn" onclick={() => promoteSingle(task.id)} title="Promote to board">
										<ArrowRight size={12} />
									</button>
								</div>
							{/each}
						</div>
					{/if}
				</div>
			{/each}

			{#if standaloneTasks.length > 0}
				<div class="standalone-section">
					<div class="standalone-header">
						<span class="standalone-title">Standalone Tasks</span>
						<span class="standalone-count">{standaloneTasks.length}</span>
						<button class="select-all-btn" onclick={() => selectAll(standaloneTasks)}>
							{standaloneTasks.every((t: any) => selectedTasks.has(t.id)) ? 'Deselect All' : 'Select All'}
						</button>
					</div>
					{#each standaloneTasks as task, i}
						{@const depth = getDepDepth(task)}
						<div class="backlog-task" style="padding-left: calc(var(--space-4) + {depth * 16}px);">
							<label class="task-check">
								<input type="checkbox" checked={selectedTasks.has(task.id)} onchange={() => toggleTask(task.id)} />
							</label>
							<span class="task-order">{i + 1}</span>
							<span class="task-id">#{task.taskNumber}</span>
							<span class="task-title">{task.title}</span>
							<Tag variant={task.priority === 'high' ? 'danger' : task.priority === 'medium' ? 'warning' : 'default'}>
								{task.priority}
							</Tag>
							{#if task.dependencies && task.dependencies.length > 0}
								<span class="task-deps">↗ {task.dependencies.length}</span>
							{/if}
							<button class="promote-btn" onclick={() => promoteSingle(task.id)} title="Promote to board">
								<ArrowRight size={12} />
							</button>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</div>
{:else}
	<div class="loading">Loading backlog...</div>
{/if}

<style>
	.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-6); flex-wrap: wrap; gap: var(--space-4); }
	.page-header-left { display: flex; align-items: center; gap: var(--space-4); }
	.back-link { font-family: var(--font-display); font-size: var(--text-xs); color: var(--color-accent); text-decoration: none; display: flex; align-items: center; gap: 4px; }
	.page-title { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
	.backlog-count { font-family: var(--font-mono); font-size: var(--text-xs); color: var(--color-text-tertiary); background: var(--color-surface-sunken); padding: 2px 8px; border-radius: var(--radius-xs); }
	.header-actions { display: flex; gap: var(--space-2); }
	.backlog-content { min-height: 500px; }
	.backlog-main { display: flex; flex-direction: column; gap: var(--space-4); min-width: 0; }

	.empty-state { text-align: center; padding: var(--space-16); color: var(--color-text-tertiary); }
	.empty-msg { font-family: var(--font-display); font-size: var(--text-md); text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: var(--space-2); }
	.empty-hint { font-size: var(--text-sm); }

	.spec-group { border: 1px solid var(--color-border); border-radius: var(--radius-sm); overflow: hidden; }
	.spec-group-header {
		display: flex; justify-content: space-between; align-items: center;
		padding: var(--space-3) var(--space-4);
		background: var(--color-surface-raised);
		cursor: pointer;
		transition: background var(--duration-fast) ease;
	}
	.spec-group-header:hover { background: var(--color-surface-sunken); }
	.spec-group-info { display: flex; align-items: center; gap: var(--space-3); }
	.spec-icon { color: var(--color-text-secondary); }
	.spec-icon.prd { color: var(--color-spec-prd); }
	.spec-icon.feature { color: var(--color-spec-feature); }
	.spec-group-title { font-family: var(--font-display); font-size: var(--text-sm); font-weight: 600; text-transform: uppercase; letter-spacing: 0.02em; }
	.spec-group-status {
		font-family: var(--font-mono); font-size: 9px;
		padding: 1px 6px; border-radius: var(--radius-xs);
		background: var(--color-surface-sunken); color: var(--color-text-tertiary);
	}
	.spec-group-count { font-family: var(--font-mono); font-size: 9px; color: var(--color-text-tertiary); }
	.spec-group-actions { display: flex; gap: var(--space-2); }
	.breakdown-btn {
		display: inline-flex; align-items: center; gap: 4px;
		padding: var(--space-1) var(--space-3);
		font-family: var(--font-display); font-size: 9px; font-weight: 600;
		letter-spacing: 0.08em; text-transform: uppercase;
		background: var(--color-accent); color: var(--color-text-on-accent);
		border: none; border-radius: var(--radius-xs); cursor: pointer;
	}
	.breakdown-btn:hover { background: var(--color-accent-dark); }
	.select-all-btn {
		padding: var(--space-1) var(--space-3);
		font-family: var(--font-display); font-size: 9px; font-weight: 600;
		letter-spacing: 0.08em; text-transform: uppercase;
		background: transparent; color: var(--color-text-secondary);
		border: 1px solid var(--color-border); border-radius: var(--radius-xs); cursor: pointer;
	}
	.select-all-btn:hover { border-color: var(--color-accent); color: var(--color-accent); }
	.spec-group-tasks { border-top: 1px solid var(--color-border); }

	.standalone-section { border: 1px solid var(--color-border); border-radius: var(--radius-sm); overflow: hidden; }
	.standalone-header {
		display: flex; align-items: center; gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		background: var(--color-surface-raised);
		border-bottom: 1px solid var(--color-border);
	}
	.standalone-title { font-family: var(--font-display); font-size: var(--text-xs); font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-secondary); }
	.standalone-count { font-family: var(--font-mono); font-size: 9px; color: var(--color-text-tertiary); }
	.standalone-header .select-all-btn { margin-left: auto; }

	.backlog-task {
		display: flex; align-items: center; gap: var(--space-3);
		padding: var(--space-2) var(--space-4);
		border-bottom: 1px solid var(--color-border);
		transition: background var(--duration-fast) ease;
	}
	.backlog-task:last-child { border-bottom: none; }
	.backlog-task:hover { background: var(--color-surface-raised); }
	.task-check input { cursor: pointer; accent-color: var(--color-accent); }
	.task-order { font-family: var(--font-mono); font-size: 9px; color: var(--color-text-tertiary); min-width: 16px; text-align: right; }
	.task-id { font-family: var(--font-mono); font-size: 9px; color: var(--color-accent); }
	.task-title { flex: 1; font-size: var(--text-sm); font-weight: 500; color: var(--color-text); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.task-deps { font-family: var(--font-mono); font-size: 9px; color: var(--color-text-tertiary); }
	.promote-btn {
		width: 28px; height: 28px;
		display: flex; align-items: center; justify-content: center;
		background: transparent; color: var(--color-text-tertiary);
		border: 1px solid var(--color-border); border-radius: var(--radius-xs);
		cursor: pointer; transition: all var(--duration-fast) ease;
	}
	.promote-btn:hover { color: var(--color-accent); border-color: var(--color-accent); background: var(--color-accent-muted); }
	.loading { text-align: center; padding: var(--space-16); font-family: var(--font-mono); color: var(--color-text-tertiary); }
</style>
