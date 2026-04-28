<script lang="ts">
	import { toasts, addToast, removeToast, type ToastType } from '$lib/stores/toast.svelte';
	import { X } from 'lucide-svelte';

	export { addToast, removeToast, type ToastType };
</script>

<div class="toast-container">
	{#each toasts as toast (toast.id)}
		<div class="toast toast-{toast.type}" class:is-visible={toast.visible}>
			<div class="toast-indicator"></div>
			<div class="toast-body">
				<div class="toast-title">{toast.title}</div>
				{#if toast.message}
					<div class="toast-message">{toast.message}</div>
				{/if}
			</div>
			<button class="toast-close" onclick={() => removeToast(toast.id)}><X size={12} /></button>
			{#if toast.autoDismiss}
				<div class="toast-progress" style="animation-duration: {toast.duration}ms"></div>
			{/if}
		</div>
	{/each}
</div>

<style>
	.toast-container {
		position: fixed;
		bottom: var(--space-6);
		right: var(--space-6);
		display: flex;
		flex-direction: column-reverse;
		gap: var(--space-2);
		z-index: 1100;
		pointer-events: none;
	}
	.toast {
		display: flex;
		align-items: flex-start;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		box-shadow: var(--shadow-md);
		min-width: 300px;
		max-width: 420px;
		pointer-events: auto;
		transform: translateX(110%);
		opacity: 0;
		transition: transform var(--duration-slow) var(--ease-out-expo), opacity var(--duration-slow) var(--ease-out-expo);
		position: relative;
		overflow: hidden;
	}
	.toast.is-visible { transform: translateX(0); opacity: 1; }
	.toast-indicator { width: 3px; align-self: stretch; flex-shrink: 0; }
	.toast-default .toast-indicator { background: var(--color-accent); }
	.toast-success .toast-indicator { background: var(--color-success); }
	.toast-warning .toast-indicator { background: var(--color-warning); }
	.toast-danger .toast-indicator { background: var(--color-danger); }
	.toast-body { flex: 1; display: flex; flex-direction: column; gap: 2px; }
	.toast-title {
		font-family: var(--font-display); font-size: var(--text-xs); font-weight: 600;
		letter-spacing: 0.08em; text-transform: uppercase; color: var(--color-text);
	}
	.toast-message { font-size: var(--text-sm); line-height: var(--leading-normal); color: var(--color-text-secondary); }
	.toast-close {
		width: 20px; height: 20px; display: flex; align-items: center; justify-content: center;
		background: transparent; border: none; cursor: pointer;
		color: var(--color-text-tertiary); font-size: 12px; line-height: 1; flex-shrink: 0;
		transition: color var(--duration-fast) ease;
	}
	.toast-close:hover { color: var(--color-text); }
	.toast-progress {
		position: absolute; bottom: 0; left: 0; height: 2px;
		background: var(--color-accent); transform-origin: left;
		animation: shrink linear forwards;
	}
	.toast-success .toast-progress { background: var(--color-success); }
	.toast-warning .toast-progress { background: var(--color-warning); }
	.toast-danger .toast-progress { background: var(--color-danger); }
	@keyframes shrink { from { transform: scaleX(1); } to { transform: scaleX(0); } }
</style>
