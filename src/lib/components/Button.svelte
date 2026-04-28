<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	interface Props extends HTMLButtonAttributes {
		variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
		size?: 'sm' | 'md' | 'lg';
		children: Snippet;
	}

	let { variant = 'primary', size = 'md', children, ...rest }: Props = $props();
</script>

<button class="btn btn-{variant} btn-{size}" {...rest}>
	{@render children()}
</button>

<style>
	.btn {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-4);
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		line-height: 1.4;
		cursor: pointer;
		border: 1px solid transparent;
		border-radius: var(--radius-xs);
		transition: transform var(--duration-fast) var(--ease-out-expo),
			background var(--duration-fast) ease,
			color var(--duration-fast) ease,
			border-color var(--duration-fast) ease;
	}
	.btn:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 2px; }
	.btn:active { transform: scale(0.97); }
	.btn-primary { background: var(--color-accent); color: var(--color-text-on-accent); border-color: var(--color-accent); }
	.btn-primary:hover { background: var(--color-accent-dark); border-color: var(--color-accent-dark); }
	.btn-secondary { background: transparent; color: var(--color-text); border-color: var(--color-border-strong); }
	.btn-secondary:hover { border-color: var(--color-accent); color: var(--color-accent); }
	.btn-ghost { background: transparent; color: var(--color-text-secondary); border-color: transparent; }
	.btn-ghost:hover { background: var(--color-surface-sunken); color: var(--color-text); }
	.btn-danger { background: var(--color-danger); color: oklch(0.97 0.005 22); border-color: var(--color-danger); }
	.btn-danger:hover { background: oklch(0.48 0.15 22); border-color: oklch(0.48 0.15 22); }
	.btn-sm { padding: var(--space-1) var(--space-3); font-size: 9px; }
	.btn-md { padding: var(--space-2) var(--space-4); font-size: var(--text-xs); }
	.btn-lg { padding: var(--space-3) var(--space-8); font-size: var(--text-sm); letter-spacing: 0.12em; }
</style>
