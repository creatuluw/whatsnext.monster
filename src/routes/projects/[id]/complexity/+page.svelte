<script lang="ts">
	import { page } from '$app/stores';
	import Button from '$lib/components/Button.svelte';
	import Tag from '$lib/components/Tag.svelte';

	let projectId = $derived(Number($page.params.id));
	let analyzing = $state(false);
	let report: any = $state(null);
	let error_msg = $state('');
	let threshold = $state(7);

	async function analyze() {
		analyzing = true;
		error_msg = '';
		try {
			const res = await fetch(`/api/projects/${projectId}/analyze-complexity`, {
				method: 'POST', headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({})
			});
			const data = await res.json();
			if (!res.ok) { error_msg = data.message; }
			else { loadReport(); }
		} catch (e: any) { error_msg = e.message; }
		analyzing = false;
	}

	async function loadReport() {
		const res = await fetch(`/api/projects/${projectId}/complexity-report`);
		report = await res.json();
	}

	async function expandAll() {
		await fetch(`/api/projects/${projectId}/tasks/expand-all`, {
			method: 'POST', headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ threshold })
		});
		await loadReport();
	}

	$effect(() => { loadReport(); });
</script>

<div class="page-header entrance">
	<div class="page-header-left">
		<h1 class="page-title">Complexity Analysis</h1>
	</div>
	<Button onclick={analyze} disabled={analyzing}>{analyzing ? 'Analyzing...' : 'Analyze All'}</Button>
</div>

{#if error_msg}
	<div class="error-msg">{error_msg}</div>
{/if}

{#if report && report.reports && report.reports.length > 0}
	<div class="stats entrance entrance-d1">
		<div class="stat"><span class="stat-value">{report.distribution.high}</span><span class="stat-label">High</span></div>
		<div class="stat"><span class="stat-value">{report.distribution.medium}</span><span class="stat-label">Medium</span></div>
		<div class="stat"><span class="stat-value">{report.distribution.low}</span><span class="stat-label">Low</span></div>
		<div class="stat"><span class="stat-value">{report.average}</span><span class="stat-label">Average</span></div>
	</div>

	<div class="actions">
		<Button variant="secondary" onclick={expandAll}>Expand High Complexity (≥{threshold})</Button>
	</div>

	<div class="report-table entrance entrance-d2">
		<div class="table-header">
			<span>Task</span><span>Score</span><span>Bar</span><span>Subtasks</span><span>Action</span>
		</div>
		{#each report.reports as r}
			<div class="table-row">
				<span class="row-title">#{r.taskId} {r.taskTitle}</span>
				<span class="row-score"><Tag variant={r.score >= 7 ? 'danger' : r.score >= 4 ? 'warning' : 'success'}>{r.score}/10</Tag></span>
				<span class="row-bar"><div class="score-bar"><div class="score-fill" style="width:{r.score * 10}%"></div></div></span>
				<span class="row-subs">{r.recommendedSubtasks}</span>
				<span>
					<Button variant="ghost" size="sm" onclick={async () => {
						await fetch(`/api/projects/${projectId}/tasks/${r.taskId}/expand`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
						await loadReport();
					}}>Expand</Button>
				</span>
			</div>
		{/each}
	</div>
{:else if !analyzing}
	<div class="empty">No complexity data yet. Click "Analyze All" to start.</div>
{/if}

<style>
	.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-8); flex-wrap: wrap; gap: var(--space-4); }
	.page-header-left { display: flex; align-items: center; gap: var(--space-4); }

	.page-title { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
	.stats { display: flex; gap: var(--space-6); margin-bottom: var(--space-6); }
	.stat { display: flex; flex-direction: column; align-items: center; gap: var(--space-1); }
	.stat-value { font-family: var(--font-display); font-size: var(--text-lg); font-weight: 600; color: var(--color-text); }
	.stat-label { font-family: var(--font-mono); font-size: 9px; text-transform: uppercase; letter-spacing: 0.1em; color: var(--color-text-tertiary); }
	.actions { margin-bottom: var(--space-6); }
	.report-table { border: 1px solid var(--color-border); }
	.table-header, .table-row { display: grid; grid-template-columns: 2fr 80px 1fr 60px 80px; gap: var(--space-2); padding: var(--space-3) var(--space-4); align-items: center; }
	.table-header { background: var(--color-surface-raised); font-family: var(--font-display); font-size: 9px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-tertiary); border-bottom: 1px solid var(--color-border); }
	.table-row { border-bottom: 1px solid var(--color-border); font-size: var(--text-sm); }
	.table-row:last-child { border-bottom: none; }
	.row-title { color: var(--color-text); }
	.score-bar { height: 6px; background: var(--color-surface-sunken); border-radius: var(--radius-full); }
	.score-fill { height: 100%; background: var(--color-accent); border-radius: var(--radius-full); }
	.row-subs { font-family: var(--font-mono); font-size: var(--text-xs); color: var(--color-text-tertiary); }
	.error-msg { padding: var(--space-3); background: oklch(0.95 0.03 22); color: oklch(0.38 0.12 22); border-radius: var(--radius-xs); margin-bottom: var(--space-4); }
	.empty { text-align: center; padding: var(--space-16); font-family: var(--font-mono); color: var(--color-text-tertiary); }
</style>
