<script lang="ts">
	import { page } from '$app/stores';
	import Button from '$lib/components/Button.svelte';
	import Input from '$lib/components/Input.svelte';

	let projectId = $derived(Number($page.params.id));
	let prdText = $state('');
	let numTasks = $state(10);
	let parsing = $state(false);
	let results: any[] = $state([]);
	let error_msg = $state('');

	async function parsePRD() {
		if (!prdText.trim()) return;
		parsing = true;
		error_msg = '';
		results = [];
		try {
			const res = await fetch(`/api/projects/${projectId}/parse-prd`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ prdText, numTasks })
			});
			const data = await res.json();
			if (!res.ok) { error_msg = data.message || 'Parse failed'; }
			else { results = data.tasks || []; }
		} catch (e: any) {
			error_msg = e.message;
		}
		parsing = false;
	}

	function handleFileUpload(e: Event) {
		const input = e.target as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		if (!file.name.endsWith('.txt') && !file.name.endsWith('.md')) {
			error_msg = 'Only .txt and .md files are accepted';
			return;
		}
		const reader = new FileReader();
		reader.onload = () => { prdText = reader.result as string; };
		reader.readAsText(file);
	}
</script>

<div class="page-header entrance">
	<div class="page-header-left">
		<h1 class="page-title">Parse PRD</h1>
	</div>
</div>

<div class="parse-section entrance entrance-d1">
	<div class="parse-form">
		<div class="field">
			<label class="field-label">PRD Text</label>
			<textarea
				class="prd-input"
				placeholder="Paste your Product Requirements Document here..."
				bind:value={prdText}
			></textarea>
		</div>
		<div class="field">
			<label class="field-label">Upload File (.txt, .md)</label>
			<input type="file" accept=".txt,.md" onchange={handleFileUpload} />
		</div>
		<div class="field">
			<label class="field-label">Number of Tasks</label>
			<input type="range" min="1" max="50" bind:value={numTasks} />
			<span class="range-value">{numTasks}</span>
		</div>
		<Button onclick={parsePRD} disabled={parsing}>
			{parsing ? 'Parsing...' : 'Parse PRD'}
		</Button>
	</div>

	{#if error_msg}
		<div class="error-msg">{error_msg}</div>
	{/if}

	{#if results.length > 0}
		<div class="results">
			<h2 class="results-title">Generated {results.length} Tasks</h2>
			<a href="/projects/{projectId}" class="btn btn-primary">View on Board →</a>
			{#each results as task}
				<div class="result-item">
					<div class="result-header">
						<span class="result-id">#{task.taskNumber}</span>
						<span class="result-title">{task.title}</span>
					</div>
					{#if task.description}
						<p class="result-desc">{task.description}</p>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-8); }
	.page-header-left { display: flex; align-items: center; gap: var(--space-4); }

	.page-title { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
	.parse-section { max-width: 800px; }
	.parse-form { display: flex; flex-direction: column; gap: var(--space-4); }
	.field { display: flex; flex-direction: column; gap: var(--space-2); }
	.field-label { font-family: var(--font-display); font-size: var(--text-xs); font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text); }
	.prd-input {
		min-height: 200px; padding: var(--space-3); border: 1px solid var(--color-border-strong);
		font-family: var(--font-body); font-size: var(--text-sm); color: var(--color-text);
		background: var(--color-surface); border-radius: var(--radius-xs); resize: vertical;
	}
	.prd-input:focus { outline: none; border-color: var(--color-accent); box-shadow: 0 0 0 2px var(--color-accent-muted); }
	.range-value { font-family: var(--font-mono); font-size: var(--text-sm); color: var(--color-accent); }
	.error-msg { padding: var(--space-3); background: oklch(0.95 0.03 22); color: oklch(0.38 0.12 22); border-radius: var(--radius-xs); margin-top: var(--space-4); }
	.results { margin-top: var(--space-8); }
	.results-title { font-family: var(--font-display); font-size: var(--text-md); font-weight: 600; letter-spacing: 0.02em; text-transform: uppercase; margin-bottom: var(--space-4); }
	.result-item { padding: var(--space-4); border: 1px solid var(--color-border); margin-bottom: var(--space-2); border-radius: var(--radius-xs); }
	.result-header { display: flex; align-items: center; gap: var(--space-3); }
	.result-id { font-family: var(--font-mono); font-size: var(--text-xs); color: var(--color-accent); }
	.result-title { font-family: var(--font-display); font-size: var(--text-sm); font-weight: 600; text-transform: uppercase; }
	.result-desc { font-size: var(--text-sm); color: var(--color-text-secondary); margin-top: var(--space-2); }
	.btn { display: inline-flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-4); font-family: var(--font-display); font-size: var(--text-xs); font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; cursor: pointer; border: 1px solid transparent; border-radius: var(--radius-xs); text-decoration: none; }
	.btn-primary { background: var(--color-accent); color: var(--color-text-on-accent); }
</style>
