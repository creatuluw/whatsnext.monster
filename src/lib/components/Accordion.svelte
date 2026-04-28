<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		ref?: string;
		title: string;
		open?: boolean;
		children: Snippet;
	}

	let { ref = '', title, open = false, children }: Props = $props();
	let isOpen = $state(open);

	function toggle() { isOpen = !isOpen; }
</script>

<div class="accordion">
	<button class="accordion-trigger" aria-expanded={isOpen} onclick={toggle}>
		<span class="accordion-trigger-left">
			{#if ref}
				<span class="accordion-ref">{ref}</span>
			{/if}
			{title}
		</span>
		<span class="accordion-icon">▾</span>
	</button>
	<div class="accordion-panel" aria-hidden={!isOpen}>
		{#if isOpen}
			<div class="accordion-content">
				{@render children()}
			</div>
		{/if}
	</div>
</div>

<style>
	.accordion { border: 1px solid var(--color-border); background: var(--color-surface); }
	.accordion + .accordion { border-top: none; }
	.accordion-trigger {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-4) var(--space-6);
		background: var(--color-surface);
		border: none;
		cursor: pointer;
		font-family: var(--font-display);
		font-size: var(--text-sm);
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--color-text);
		text-align: left;
		transition: background var(--duration-fast) ease, color var(--duration-fast) ease;
	}
	.accordion-trigger:hover { background: var(--color-surface-raised); }
	.accordion-trigger:focus-visible { outline: 2px solid var(--color-accent); outline-offset: -2px; z-index: 1; }
	.accordion-trigger-left { display: flex; align-items: center; gap: var(--space-3); }
	.accordion-ref { font-family: var(--font-mono); font-size: 9px; letter-spacing: 0.08em; color: var(--color-accent); min-width: 48px; }
	.accordion-icon {
		width: 16px; height: 16px;
		display: flex; align-items: center; justify-content: center;
		transition: transform var(--duration-base) var(--ease-out-expo);
		color: var(--color-text-tertiary);
		flex-shrink: 0;
	}
	.accordion-trigger[aria-expanded="true"] .accordion-icon { transform: rotate(180deg); }
	.accordion-trigger[aria-expanded="true"] { background: var(--color-surface-raised); border-bottom: 1px solid var(--color-border); }
	.accordion-panel { overflow: hidden; }
	.accordion-content {
		padding: var(--space-6);
		font-size: var(--text-sm);
		line-height: var(--leading-relaxed);
		color: var(--color-text-secondary);
	}
</style>
