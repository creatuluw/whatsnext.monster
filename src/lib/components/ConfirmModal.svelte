<script lang="ts">
	import { X } from 'lucide-svelte';
	import Button from '$lib/components/Button.svelte';

	interface Props {
		open?: boolean;
		title?: string;
		ref?: string;
		message?: string;
		confirmLabel?: string;
		variant?: 'danger' | 'primary';
		onconfirm?: () => void;
		onclose?: () => void;
	}

	let {
		open = $bindable(false),
		title = '',
		ref = '',
		message = '',
		confirmLabel = 'Confirm',
		variant = 'danger',
		onconfirm,
		onclose
	}: Props = $props();

	function handleBackdrop(e: MouseEvent) {
		if (e.target === e.currentTarget) {
			open = false;
			onclose?.();
		}
	}

	function handleClose() {
		open = false;
		onclose?.();
	}

	function handleConfirm() {
		onconfirm?.();
		open = false;
	}
</script>

{#if open}
	<div class="modal-backdrop" onclick={handleBackdrop} role="dialog" aria-modal="true">
		<div class="modal">
			<div class="modal-header">
				<div class="modal-header-left">
					{#if title}
						<span class="modal-title">{title}</span>
					{/if}
					{#if ref}
						<span class="modal-header-ref">{ref}</span>
					{/if}
				</div>
				<button class="modal-close" onclick={handleClose} aria-label="Close">
					<X size={14} />
				</button>
			</div>
			<div class="modal-body">
				<p class="message">{message}</p>
			</div>
			<div class="modal-footer">
				<Button variant="secondary" onclick={handleClose}>Cancel</Button>
				<Button {variant} onclick={handleConfirm}>{confirmLabel}</Button>
			</div>
		</div>
	</div>
{/if}

<style>
	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: oklch(0.14 0.01 250 / 0.6);
		backdrop-filter: blur(4px);
		-webkit-backdrop-filter: blur(4px);
		z-index: 1000;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.modal {
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		box-shadow: var(--shadow-lg);
		width: 90%;
		max-width: 520px;
		transform: translateY(0) scale(1);
		transition: transform var(--duration-slow) var(--ease-out-expo);
	}
	.modal-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-6);
		border-bottom: 1px solid var(--color-border);
	}
	.modal-header-left {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}
	.modal-header-ref {
		font-family: var(--font-mono);
		font-size: 9px;
		letter-spacing: 0.1em;
		color: var(--color-accent);
	}
	.modal-title {
		font-family: var(--font-display);
		font-size: var(--text-md);
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--color-text);
	}
	.modal-close {
		width: 28px;
		height: 28px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: transparent;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		cursor: pointer;
		color: var(--color-text-tertiary);
		font-size: 14px;
		line-height: 1;
		transition: color var(--duration-fast) ease,
			border-color var(--duration-fast) ease,
			background var(--duration-fast) ease;
	}
	.modal-close:hover {
		color: var(--color-text);
		border-color: var(--color-border-strong);
		background: var(--color-surface-sunken);
	}
	.modal-close:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 1px;
	}
	.modal-body {
		padding: var(--space-6);
	}
	.message {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
		line-height: var(--leading-normal);
		margin: 0;
	}
	.modal-footer {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: var(--space-3);
		padding: var(--space-4) var(--space-6);
		border-top: 1px dashed var(--color-border);
	}
</style>
