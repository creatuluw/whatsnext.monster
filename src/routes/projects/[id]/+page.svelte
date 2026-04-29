<script lang="ts">
	import { page } from '$app/stores';
	import { onMount } from 'svelte';
	import Button from '$lib/components/Button.svelte';
	import NodeTree from '$lib/components/NodeTree.svelte';
	import { ExternalLink, Inbox, BarChart3 } from 'lucide-svelte';
	import ArtifactDrawer from '$lib/components/ArtifactDrawer.svelte';

	type CodegraphStatus = 'idle' | 'running' | 'ready' | 'stale' | 'error';

	let projectId: number = $derived(Number($page.params.id));
	let project: any = $state(null);
	let tree: any[] = $state([]);
	let projectInfo: any = $state(null);
	let loading = $state(true);
	let codegraphStatus: CodegraphStatus = $state('idle');
	let codegraphEntityCount: number = $state(0);
	let codegraphPollInterval: ReturnType<typeof setInterval> | null = null;

	let drawerOpen = $state(false);
	let drawerType = $state<'project-info' | 'prd' | 'feature' | 'task'>('project-info');
	let drawerId = $state<number>(0);
	let drawerParentId = $state<number>(0);

	$effect(() => {
		loadData();
	});

	onMount(() => {
		pollCodegraphStatus();
		codegraphPollInterval = setInterval(pollCodegraphStatus, 3000);
		return () => {
			if (codegraphPollInterval) clearInterval(codegraphPollInterval);
		};
	});

	async function pollCodegraphStatus() {
		try {
			const res = await fetch('/api/codegraph/status');
			const data = await res.json();
			codegraphStatus = data.status;
			codegraphEntityCount = data.entityCount || 0;
			if (codegraphStatus === 'ready' && codegraphPollInterval) {
				clearInterval(codegraphPollInterval);
				codegraphPollInterval = setInterval(pollCodegraphStatus, 30000);
			}
		} catch {
			codegraphStatus = 'error';
		}
	}

	async function loadData() {
		loading = true;
		const [projRes, treeRes] = await Promise.all([
			fetch(`/api/projects/${projectId}`),
			fetch(`/api/projects/${projectId}/hierarchy`)
		]);
		project = await projRes.json();
		const hierarchyData = await treeRes.json();
		tree = hierarchyData.tree ?? hierarchyData;
		projectInfo = hierarchyData.projectInfo ?? null;
		loading = false;
	}

	function handleAdd(parentId: number, parentType: string) {
		drawerParentId = parentId;
		if (parentType === 'prd') {
			drawerType = 'feature';
		} else {
			drawerType = 'task';
		}
		drawerId = 0;
		drawerOpen = true;
	}

	function handleAddRoot(type: 'prd' | 'feature') {
		drawerType = type;
		drawerId = 0;
		drawerParentId = 0;
		drawerOpen = true;
	}

	function handleNavigate(type: string, id: number) {
		drawerType = type as 'prd' | 'feature' | 'task';
		drawerId = id;
		drawerParentId = 0;
		drawerOpen = true;
	}

	function handleProjectInfo() {
		drawerType = 'project-info';
		drawerId = 0;
		drawerParentId = 0;
		drawerOpen = true;
	}
</script>

{#if loading}
	<div class="loading">Loading...</div>
{:else if project}
	<div class="page-header entrance">
		<div>
			<h1 class="page-title">
				{project.name}
				<span class="codegraph-label" class:running={codegraphStatus === 'running'} class:ready={codegraphStatus === 'ready'} class:error={codegraphStatus === 'error'}>
					{#if codegraphStatus === 'running'}
						<span class="label-pulse"></span>
						Indexing...
					{:else if codegraphStatus === 'ready'}
						{codegraphEntityCount} mapped
					{:else if codegraphStatus === 'error'}
						Offline
					{/if}
				</span>
			</h1>
			{#if project.description}
				<p class="page-desc">{project.description}</p>
			{/if}
		</div>
		<div class="header-actions">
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

	<div class="tree-section entrance entrance-d1">
		<NodeTree {tree} {projectInfo} {projectId} onadd={handleAdd} onaddroot={handleAddRoot} onnavigate={handleNavigate} onprojectinfo={handleProjectInfo} />
	</div>

	<ArtifactDrawer
		{projectId}
		bind:editOpen={drawerOpen}
		bind:editType={drawerType}
		bind:editId={drawerId}
		bind:editParentId={drawerParentId}
		onsave={loadData}
	/>
{:else}
	<div class="loading">Project not found</div>
{/if}

<style>
	.page-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: var(--space-6); flex-wrap: wrap; gap: var(--space-4); }
	.page-title {
		font-family: var(--font-display);
		font-size: var(--text-xl);
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--color-text);
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}
	.page-desc { font-size: var(--text-sm); color: var(--color-text-secondary); margin-top: var(--space-2); }
	.header-actions { display: flex; flex-direction: column; gap: var(--space-3); align-items: flex-end; }
	.nav-buttons { display: flex; gap: var(--space-2); flex-wrap: wrap; }
	.tree-section {
		background: var(--color-surface);
		border-radius: var(--radius-md);
		padding: var(--space-4);
	}
	.loading { text-align: center; padding: var(--space-16); font-family: var(--font-mono); color: var(--color-text-tertiary); }

	.codegraph-label {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-family: var(--font-mono);
		font-size: 11px;
		font-weight: 500;
		letter-spacing: 0.03em;
		text-transform: uppercase;
		padding: 2px 8px;
		border-radius: var(--radius-sm);
		line-height: 1;
		vertical-align: middle;
		background: var(--color-surface);
		color: var(--color-text-tertiary);
		border: 1px solid var(--color-border);
	}

	.codegraph-label.ready {
		color: oklch(0.72 0.14 160);
		border-color: oklch(0.72 0.14 160 / 0.25);
		background: oklch(0.72 0.14 160 / 0.08);
	}

	.codegraph-label.running {
		color: oklch(0.75 0.14 85);
		border-color: oklch(0.75 0.14 85 / 0.25);
		background: oklch(0.75 0.14 85 / 0.08);
	}

	.codegraph-label.error {
		color: oklch(0.65 0.18 25);
		border-color: oklch(0.65 0.18 25 / 0.25);
		background: oklch(0.65 0.18 25 / 0.08);
	}

	.label-pulse {
		display: inline-block;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: oklch(0.75 0.14 85);
		animation: pulse 1.4s ease-in-out infinite;
	}

	@keyframes pulse {
		0%, 100% { opacity: 1; transform: scale(1); }
		50% { opacity: 0.4; transform: scale(0.8); }
	}
</style>