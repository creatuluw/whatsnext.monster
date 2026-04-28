<script lang="ts">
	import { page } from '$app/stores';
	import Button from '$lib/components/Button.svelte';

	let projectId = $derived(Number($page.params.id));
	let format = $state('json');
	let filterStatus = $state('');
	let filterTag = $state('');

	function downloadExport() {
		const params = new URLSearchParams({ format });
		if (filterStatus) params.set('status', filterStatus);
		if (filterTag) params.set('tagId', filterTag);
		window.location.href = `/api/projects/${projectId}/export?${params}`;
	}
</script>

<div class="page-header entrance">
	<div class="page-header-left">
		<h1 class="page-title">Export</h1>
	</div>
</div>

<div class="export-form entrance entrance-d1">
	<div class="field">
		<label class="field-label">Format</label>
		<div class="format-options">
			<button class="format-btn" class:active={format === 'json'} onclick={() => format = 'json'}>JSON</button>
			<button class="format-btn" class:active={format === 'markdown'} onclick={() => format = 'markdown'}>Markdown</button>
		</div>
	</div>
	<div class="field">
		<label class="field-label">Filter by Status</label>
		<select bind:value={filterStatus}>
			<option value="">All Statuses</option>
			<option value="pending">Pending</option>
			<option value="in-progress">In Progress</option>
			<option value="review">Review</option>
			<option value="done">Done</option>
		</select>
	</div>
	<Button onclick={downloadExport}>Download {format.toUpperCase()}</Button>
</div>

<style>
	.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-8); }
	.page-header-left { display: flex; align-items: center; gap: var(--space-4); }

	.page-title { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
	.export-form { max-width: 500px; display: flex; flex-direction: column; gap: var(--space-6); }
	.field { display: flex; flex-direction: column; gap: var(--space-2); }
	.field-label { font-family: var(--font-display); font-size: var(--text-xs); font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text); }
	.format-options { display: flex; gap: var(--space-2); }
	.format-btn {
		padding: var(--space-2) var(--space-4); border: 1px solid var(--color-border);
		background: var(--color-surface); font-family: var(--font-display);
		font-size: var(--text-xs); font-weight: 600; letter-spacing: 0.08em;
		text-transform: uppercase; cursor: pointer; border-radius: var(--radius-xs);
		transition: all var(--duration-fast) ease;
	}
	.format-btn.active { background: var(--color-accent); color: var(--color-text-on-accent); border-color: var(--color-accent); }
	select {
		padding: var(--space-2) var(--space-3); border: 1px solid var(--color-border-strong);
		font-family: var(--font-mono); font-size: var(--text-sm); color: var(--color-text);
		background: var(--color-surface); border-radius: var(--radius-xs);
	}
</style>
