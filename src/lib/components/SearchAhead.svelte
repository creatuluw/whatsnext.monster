<script lang="ts">
	interface Props {
		placeholder?: string;
		options: { value: string; label: string; meta?: string }[];
		onselect: (value: string) => void;
	}

	let { placeholder = 'Search...', options = [], onselect }: Props = $props();
	let query = $state('');
	let isOpen = $state(false);
	let highlighted = $state(-1);
	let selected: string[] = $state([]);

	let filtered = $derived(
		options.filter((o) =>
			o.label.toLowerCase().includes(query.toLowerCase())
		)
	);

	function handleInput() {
		isOpen = query.length > 0;
		highlighted = -1;
	}

	function handleKeydown(e: KeyboardEvent) {
		if (!isOpen) return;
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			highlighted = Math.min(highlighted + 1, filtered.length - 1);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			highlighted = Math.max(highlighted - 1, 0);
		} else if (e.key === 'Enter' && highlighted >= 0) {
			e.preventDefault();
			selectOption(filtered[highlighted].value);
		} else if (e.key === 'Escape') {
			isOpen = false;
		}
	}

	function selectOption(value: string) {
		if (!selected.includes(value)) {
			selected = [...selected, value];
			onselect(value);
		}
		query = '';
		isOpen = false;
	}

	function removeChip(value: string) {
		selected = selected.filter((s) => s !== value);
	}
</script>

<div class="searchahead">
	<div class="searchahead-input-wrap" class:has-dropdown={isOpen}>
		<input
			class="searchahead-input"
			{placeholder}
			bind:value={query}
			oninput={handleInput}
			onkeydown={handleKeydown}
			onfocus={() => { if (query.length > 0) isOpen = true; }}
			onblur={() => setTimeout(() => { isOpen = false; }, 150)}
		/>
	</div>
	{#if isOpen && filtered.length > 0}
		<div class="searchahead-dropdown is-open">
			{#each filtered as option, i}
				<div
					class="searchahead-option"
					class:is-highlighted={i === highlighted}
					onclick={() => selectOption(option.value)}
					role="option"
				>
					<span class="searchahead-option-text">{option.label}</span>
					{#if option.meta}
						<span class="searchahead-option-meta">{option.meta}</span>
					{/if}
				</div>
			{/each}
		</div>
	{/if}
	{#if selected.length > 0}
		<div class="searchahead-selection">
			{#each selected as value}
				<button class="searchahead-chip" onclick={() => removeChip(value)}>
					{options.find((o) => o.value === value)?.label ?? value}
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.searchahead { position: relative; width: 100%; max-width: 420px; }
	.searchahead-input-wrap { position: relative; display: flex; align-items: center; }
	.searchahead-input {
		width: 100%;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border-strong);
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		color: var(--color-text);
		background: var(--color-surface);
		border-radius: var(--radius-xs);
		transition: border-color var(--duration-fast) ease, box-shadow var(--duration-fast) ease;
	}
	.searchahead-input::placeholder { color: var(--color-text-tertiary); }
	.searchahead-input:focus { outline: none; border-color: var(--color-accent); box-shadow: 0 0 0 2px var(--color-accent-muted); }
	.searchahead-dropdown {
		position: absolute;
		top: calc(100% + 2px);
		left: 0; right: 0;
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		box-shadow: var(--shadow-md);
		max-height: 240px;
		overflow-y: auto;
		z-index: 50;
	}
	.searchahead-option {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-2) var(--space-3);
		cursor: pointer;
		transition: background var(--duration-fast) ease;
	}
	.searchahead-option:hover, .searchahead-option.is-highlighted { background: var(--color-accent-muted); }
	.searchahead-option-text { font-family: var(--font-mono); font-size: var(--text-sm); color: var(--color-text); }
	.searchahead-option-meta { font-family: var(--font-mono); font-size: 9px; color: var(--color-text-tertiary); letter-spacing: 0.02em; }
	.searchahead-selection { margin-top: var(--space-4); display: flex; flex-wrap: wrap; gap: var(--space-2); min-height: 24px; }
	.searchahead-chip {
		display: inline-flex; align-items: center; gap: var(--space-1);
		padding: 2px var(--space-2);
		background: var(--color-accent-muted);
		border: 1px solid oklch(0.82 0.03 250);
		border-radius: var(--radius-xs);
		font-family: var(--font-mono);
		font-size: 9px; letter-spacing: 0.06em; text-transform: uppercase;
		color: var(--color-accent-dark);
		cursor: pointer;
		transition: background var(--duration-fast) ease;
	}
	.searchahead-chip:hover { background: oklch(0.88 0.03 250); }
</style>
