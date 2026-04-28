<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		percent: number;
		label?: string;
		children?: Snippet;
	}

	let { percent, label = '', children }: Props = $props();
	let clamped = $derived(Math.max(0, Math.min(100, percent)));
</script>

<div class="progress-bar">
	{#if label}
		<div class="progress-label">{label}</div>
	{/if}
	<div class="progress-track">
		<div class="progress-fill" style="width: {clamped}%"></div>
	</div>
	<div class="progress-value">{clamped}%</div>
	{#if children}
		{@render children()}
	{/if}
</div>

<style>
	.progress-bar { display: flex; align-items: center; gap: var(--space-3); }
	.progress-label {
		font-family: var(--font-display); font-size: var(--text-xs); font-weight: 600;
		letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-text-secondary);
		white-space: nowrap;
	}
	.progress-track {
		flex: 1; height: 6px; background: var(--color-surface-sunken);
		border-radius: var(--radius-full); overflow: hidden;
	}
	.progress-fill {
		height: 100%; background: var(--color-accent);
		border-radius: var(--radius-full);
		transition: width var(--duration-slow) var(--ease-out-expo);
	}
	.progress-value {
		font-family: var(--font-mono); font-size: var(--text-xs);
		color: var(--color-text-tertiary); letter-spacing: 0.04em;
		min-width: 36px; text-align: right;
	}
</style>
