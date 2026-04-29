<script lang="ts">
	import NodeTree from '$lib/components/NodeTree.svelte';
	import { Network, Square } from 'lucide-svelte';

	interface ProjectData {
		id: number;
		name: string;
		description: string;
		folderPath: string;
		progress: number;
		taskCount: number;
	}

	let projects: ProjectData[] = $state([]);
	let hierarchies: Map<number, any[]> = $state(new Map());
	let loading = $state(true);
	let expandedProjects = $state<Set<number>>(new Set());

	$effect(() => {
		loadAll();
	});

	async function loadAll() {
		loading = true;
		const res = await fetch('/api/projects');
		projects = await res.json();

		const results = await Promise.all(
			projects.map(async (p) => {
				const res = await fetch(`/api/projects/${p.id}/hierarchy`);
				return { id: p.id, tree: await res.json() };
			})
		);

		const map = new Map<number, any[]>();
		for (const r of results) map.set(r.id, r.tree);
		hierarchies = map;
		loading = false;
	}

	function toggleProject(id: number) {
		const next = new Set(expandedProjects);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		expandedProjects = next;
	}

	function getTaskCount(tree: any[]): number {
		let count = 0;
		for (const prd of tree) {
			for (const feat of (prd.children || [])) {
				count += (feat.children || []).length;
			}
		}
		return count;
	}

	function handleAdd(projectId: number, parentId: number, parentType: string) {
		window.location.href = `/projects/${projectId}`;
	}
</script>

<div class="page-header entrance">
	<div class="page-header-left">
		<h1 class="page-title">Hierarchy</h1>
		<span class="page-count">{projects.length} projects</span>
	</div>
</div>

{#if loading}
	<div class="loading">Loading...</div>
{:else if projects.length === 0}
	<div class="empty-state entrance entrance-d1">
		<Square size={48} class="empty-icon-lucide" />
		<h2 class="empty-title">No Projects Yet</h2>
		<p class="empty-desc">Create a project first to see its PRD → Feature → Task hierarchy.</p>
	</div>
{:else}
	<div class="projects-tree">
		{#each projects as project (project.id)}
			{@const tree = hierarchies.get(project.id) || []}
			{@const isExpanded = expandedProjects.has(project.id)}
			{@const taskCount = getTaskCount(tree)}
			<div class="project-section entrance entrance-d{project.id % 6 > 4 ? 4 : project.id % 6}">
				<button class="project-header" onclick={() => toggleProject(project.id)}>
					<span class="project-chevron" class:project-chevron-open={isExpanded}>
						<Network size={16} />
					</span>
					<span class="project-name">{project.name}</span>
					<span class="project-meta">{taskCount} tasks · {project.progress}%</span>
				</button>
				{#if isExpanded}
					<div class="project-tree">
						{#if tree.length > 0}
							<NodeTree {tree} projectId={project.id} onadd={(parentId: number, parentType: string) => handleAdd(project.id, parentId, parentType)} onaddroot={() => window.location.href = `/projects/${project.id}/tree`} />
						{:else}
							<div class="empty-tree">
								<p>No specs or tasks yet. <a href="/projects/{project.id}">Go to project</a> to create some.</p>
							</div>
						{/if}
					</div>
				{/if}
			</div>
		{/each}
	</div>
{/if}

<style>
	.page-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: var(--space-8);
	}
	.page-header-left { display: flex; align-items: baseline; gap: var(--space-4); }
	.page-title {
		font-family: var(--font-display);
		font-size: var(--text-xl);
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--color-text);
	}
	.page-count {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-text-tertiary);
	}

	.projects-tree {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.project-section {
		border-radius: var(--radius-md);
		overflow: hidden;
		background: var(--color-surface);
	}

	.project-header {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		width: 100%;
		padding: var(--space-4) var(--space-5);
		background: none;
		border: none;
		cursor: pointer;
		text-align: left;
		font-family: inherit;
		transition: background var(--duration-fast) ease;
	}

	.project-header:hover {
		background: var(--color-surface-raised);
	}

	.project-chevron {
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--color-accent);
		transition: transform var(--duration-fast) ease;
	}

	.project-chevron-open {
		transform: rotate(0deg);
	}

	.project-name {
		flex: 1;
		font-family: var(--font-display);
		font-size: var(--text-md);
		font-weight: 600;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--color-text);
	}

	.project-meta {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-text-tertiary);
	}

	.project-tree {
		border-top: 1px solid var(--color-border);
		padding: var(--space-4) var(--space-5);
	}

	.empty-tree {
		text-align: center;
		padding: var(--space-8);
		color: var(--color-text-tertiary);
		font-size: var(--text-sm);
	}

	.empty-tree a {
		color: var(--color-accent);
		text-decoration: underline;
	}

	.empty-state {
		text-align: center;
		padding: var(--space-24) var(--space-8);
	}
	:global(.empty-icon-lucide) { color: var(--color-text-tertiary); margin-bottom: var(--space-4); }
	.empty-title {
		font-family: var(--font-display);
		font-size: var(--text-lg);
		font-weight: 600;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--color-text);
		margin-bottom: var(--space-3);
	}
	.empty-desc {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
		max-width: 40ch;
		margin: 0 auto;
	}

	.loading {
		text-align: center;
		padding: var(--space-16);
		font-family: var(--font-mono);
		color: var(--color-text-tertiary);
	}
</style>