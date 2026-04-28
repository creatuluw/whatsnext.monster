<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		id?: string;
		title?: string;
		footer?: Snippet;
		children: Snippet;
	}

	let { id = '', title = '', footer, children }: Props = $props();
</script>

<div class="card">
	{#if id}
		<div class="card-id">{id}</div>
	{/if}
	{#if title}
		<h3 class="card-title">{title}</h3>
	{/if}
	<div class="card-body">
		{@render children()}
	</div>
	{#if footer}
		<div class="card-footer">
			{@render footer()}
		</div>
	{/if}
</div>

<style>
	.card {
		background: var(--color-surface);
		padding: var(--space-8);
		position: relative;
		transition: background var(--duration-fast) ease;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-sm);
	}
	.card:hover { background: var(--color-surface-raised); }
	.card-id {
		font-family: var(--font-mono);
		font-size: 9px;
		letter-spacing: 0.1em;
		color: var(--color-text-tertiary);
		margin-bottom: var(--space-4);
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}
	.card-id::before {
		content: '';
		width: 4px;
		height: 4px;
		background: var(--color-accent);
	}
	.card-title {
		font-family: var(--font-display);
		font-size: var(--text-md);
		font-weight: 600;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--color-text);
		margin-bottom: var(--space-3);
	}
	.card-body {
		font-size: var(--text-sm);
		line-height: var(--leading-relaxed);
		color: var(--color-text-secondary);
	}
	.card-footer {
		margin-top: var(--space-6);
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding-top: var(--space-4);
		border-top: 1px dashed var(--color-border);
	}
</style>
