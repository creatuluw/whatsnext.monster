<script lang="ts">
	import { page } from '$app/stores';
	import Button from '$lib/components/Button.svelte';
	import NodeTree from '$lib/components/NodeTree.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import Input from '$lib/components/Input.svelte';
	import { FileText, Layers, Network } from 'lucide-svelte';

	let projectId: number = $derived(Number($page.params.id));
	let project: any = $state(null);
	let tree: any[] = $state([]);
	let loading = $state(true);

	let showAddModal = $state(false);
	let addParentId = $state(0);
	let addParentType = $state('prd');
	let newItemTitle = $state('');
	let newItemDesc = $state('');
	let creating = $state(false);

	$effect(() => {
		loadData();
	});

	async function loadData() {
		loading = true;
		const [projRes, treeRes] = await Promise.all([
			fetch(`/api/projects/${projectId}`),
			fetch(`/api/projects/${projectId}/hierarchy`)
		]);
		project = await projRes.json();
		tree = await treeRes.json();
		loading = false;
	}

	function handleAdd(parentId: number, parentType: string) {
		addParentId = parentId;
		addParentType = parentType;
		newItemTitle = '';
		newItemDesc = '';
		showAddModal = true;
	}

	function handleAddRoot(type: 'prd' | 'feature') {
		addParentId = 0;
		addParentType = type;
		newItemTitle = '';
		newItemDesc = '';
		showAddModal = true;
	}

	async function handleModalSave() {
		if (!newItemTitle.trim()) return;
		creating = true;
		if (addParentType === 'prd' && addParentId === 0) {
			await fetch(`/api/projects/${projectId}/specs`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: newItemTitle.trim(),
					description: newItemDesc.trim(),
					content: '',
					type: 'prd'
				})
			});
		} else if (addParentType === 'prd') {
			await fetch(`/api/projects/${projectId}/specs`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: newItemTitle.trim(),
					description: newItemDesc.trim(),
					content: '',
					type: 'feature',
					parentId: addParentId > 0 ? addParentId : null
				})
			});
		} else if (addParentType === 'feature') {
			const tagsRes = await fetch(`/api/projects/${projectId}/tags`);
			const tags = await tagsRes.json();
			const defaultTag = tags.find((t: any) => t.isDefault) || tags[0];
			await fetch(`/api/projects/${projectId}/tasks`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: newItemTitle.trim(),
					description: newItemDesc.trim(),
					priority: 'medium',
					tagId: defaultTag?.id,
					featureId: addParentId
				})
			});
		}
		creating = false;
		showAddModal = false;
		await loadData();
	}

	const addModalTitle = $derived(
		addParentType === 'prd' && addParentId === 0 ? 'New PRD'
		: addParentType === 'prd' ? 'New Feature' : 'New Task'
	);
</script>

{#if loading}
	<div class="loading">Loading...</div>
{:else if project}
	<div class="page-header entrance">
		<div>
			<h1 class="page-title">{project.name}</h1>
			<p class="page-desc">PRD → Features → Tasks hierarchy</p>
		</div>
		<div class="header-actions">
			<Button variant="ghost" onclick={() => window.location.href = `/projects/${projectId}`}>
				← Back to Project
			</Button>
		</div>
	</div>

	<div class="tree-container entrance entrance-d1">
		<NodeTree {tree} {projectId} onadd={handleAdd} onaddroot={handleAddRoot} />
	</div>

	<Modal bind:open={showAddModal} title={addModalTitle} ref="" onclose={() => showAddModal = false} footer={(() => { return undefined; })()}>
		<div style="display:flex;flex-direction:column;gap:var(--space-4);">
			<Input label="Title" placeholder={addParentType === 'prd' ? 'Feature name' : 'Task name'} bind:value={newItemTitle} id="new-item-title" />
			<Input label="Description" placeholder="Optional description" bind:value={newItemDesc} id="new-item-desc" />
			<Button variant="primary" onclick={handleModalSave} disabled={!newItemTitle.trim() || creating}>
				{creating ? 'Creating...' : 'Create'}
			</Button>
		</div>
	</Modal>
{:else}
	<div class="loading">Project not found</div>
{/if}

<style>
	.page-header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		margin-bottom: var(--space-6);
		flex-wrap: wrap;
		gap: var(--space-4);
	}
	.page-title {
		font-family: var(--font-display);
		font-size: var(--text-xl);
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--color-text);
	}
	.page-desc {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
		margin-top: var(--space-1);
	}
	.header-actions {
		display: flex;
		gap: var(--space-2);
	}
	.tree-container {
		background: var(--color-surface);
		border-radius: var(--radius-md);
		padding: var(--space-4);
	}
	.loading {
		text-align: center;
		padding: var(--space-16);
		font-family: var(--font-mono);
		color: var(--color-text-tertiary);
	}
</style>