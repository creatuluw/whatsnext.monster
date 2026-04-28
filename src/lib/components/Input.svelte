<script lang="ts">
	interface Props {
		label?: string;
		hint?: string;
		placeholder?: string;
		value?: string;
		type?: string;
		monospace?: boolean;
		id?: string;
		onchange?: (e: Event) => void;
		oninput?: (e: Event) => void;
		onblur?: (e: Event) => void;
	}

	let { label = '', hint = '', placeholder = '', value = $bindable(''), type = 'text', monospace = true, id = '', onchange, oninput, onblur }: Props = $props();
</script>

<div class="field">
	{#if label}
		<label class="field-label" for={id}>{label}</label>
	{/if}
	<input
		{id}
		{type}
		class="input"
		class:monospace
		bind:value
		{placeholder}
		{onchange}
		{oninput}
		{onblur}
	/>
	{#if hint}
		<span class="field-hint">{hint}</span>
	{/if}
</div>

<style>
	.field { display: flex; flex-direction: column; gap: var(--space-2); }
	.field-label {
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--color-text);
	}
	.field-hint {
		font-family: var(--font-mono);
		font-size: 9px;
		color: var(--color-text-tertiary);
		letter-spacing: 0.02em;
	}
	.input {
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border-strong);
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		color: var(--color-text);
		background: var(--color-surface);
		border-radius: var(--radius-xs);
		transition: border-color var(--duration-fast) ease, box-shadow var(--duration-fast) ease;
	}
	.input::placeholder { color: var(--color-text-tertiary); font-family: var(--font-mono); }
	.input:focus { outline: none; border-color: var(--color-accent); box-shadow: 0 0 0 2px var(--color-accent-muted); }
</style>
