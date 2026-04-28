<script lang="ts">
	import type { SpecType } from '$lib/types';
	import LLMSidebar from './LLMSidebar.svelte';
	import { X, FileText, Layers, CheckSquare } from 'lucide-svelte';

	interface Props {
		open: boolean;
		projectId: number;
		specType: SpecType | 'task';
		onclose: () => void;
		onsave: (data: { title: string; description: string; content: string; type: SpecType | 'task'; priority: string }) => void;
		tagId: number;
	}

	let { open, projectId, specType, onclose, onsave, tagId }: Props = $props();

	let title = $state('');
	let description = $state('');
	let content = $state('');
	let priority = $state('medium');

	const typeConfig: Record<string, { label: string; color: string; icon: any; placeholder: string }> = {
		prd: {
			label: 'PRD',
			color: 'var(--color-spec-prd)',
			icon: FileText,
			placeholder: 'Describe the product requirements, goals, user stories, and scope...'
		},
		feature: {
			label: 'Feature',
			color: 'var(--color-spec-feature)',
			icon: Layers,
			placeholder: 'Describe the feature: what it does, acceptance criteria, edge cases...'
		},
		task: {
			label: 'Task',
			color: 'var(--color-spec-task)',
			icon: CheckSquare,
			placeholder: 'Describe the task: what needs to be done, implementation details...'
		}
	};

	let config = $derived(typeConfig[specType] || typeConfig.task);
	let llmContext = $derived(`Title: ${title}\n\nDescription: ${description}\n\nContent:\n${content}`);

	function handleSave() {
		if (!title.trim()) return;
		onsave({ title, description, content, type: specType, priority });
		title = '';
		description = '';
		content = '';
		priority = 'medium';
	}

	function handleClose() {
		title = '';
		description = '';
		content = '';
		priority = 'medium';
		onclose();
	}
</script>

{#if open}
	<div class="spec-backdrop" onclick={handleClose}>
		<div class="spec-panel" onclick={(e: MouseEvent) => e.stopPropagation()}>
			<div class="spec-main">
				<div class="spec-header">
					<div class="spec-type-badge" style="background: {config.color}20; color: {config.color}; border-color: {config.color}40;">
						<svelte:component this={config.icon} size={14} />
						{config.label}
					</div>
					<h2 class="spec-title">New {config.label}</h2>
					<button class="spec-close" onclick={handleClose}><X size={20} /></button>
				</div>
				<div class="spec-form">
					<div class="spec-field">
						<label>Title</label>
						<input
							type="text"
							placeholder="{config.label} title"
							bind:value={title}
						/>
					</div>
					<div class="spec-field">
						<label>Description</label>
						<input
							type="text"
							placeholder="Brief description"
							bind:value={description}
						/>
					</div>
					<div class="spec-field spec-field-grow">
						<label>Content</label>
						<textarea
							placeholder={config.placeholder}
							bind:value={content}
						></textarea>
					</div>
					<div class="spec-field">
						<label>Priority</label>
						<select bind:value={priority}>
							<option value="high">High</option>
							<option value="medium">Medium</option>
							<option value="low">Low</option>
						</select>
					</div>
					<div class="spec-actions">
						<button class="spec-save" style="background: {config.color}; border-color: {config.color};" onclick={handleSave} disabled={!title.trim()}>
							Create {config.label}
						</button>
						<button class="spec-cancel" onclick={handleClose}>Cancel</button>
					</div>
				</div>
			</div>
			<div class="spec-llm">
				<LLMSidebar {projectId} context={llmContext} />
			</div>
		</div>
	</div>
{/if}

<style>
	.spec-backdrop {
		position: fixed;
		inset: 0;
		background: oklch(0.14 0.01 250 / 0.5);
		z-index: 300;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.spec-panel {
		display: flex;
		width: 95vw;
		max-width: 1100px;
		height: 85vh;
		max-height: 700px;
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		box-shadow: var(--shadow-lg);
		border-radius: var(--radius-md);
		overflow: hidden;
	}
	.spec-main {
		flex: 1;
		display: flex;
		flex-direction: column;
		min-width: 0;
	}
	.spec-header {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-4) var(--space-6);
		border-bottom: 1px solid var(--color-border);
	}
	.spec-type-badge {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 2px var(--space-3);
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		border: 1px solid;
		border-radius: var(--radius-xs);
	}
	.spec-title {
		flex: 1;
		font-family: var(--font-display);
		font-size: var(--text-md);
		font-weight: 600;
		letter-spacing: 0.02em;
		text-transform: uppercase;
	}
	.spec-close {
		background: none;
		border: none;
		cursor: pointer;
		color: var(--color-text-tertiary);
	}
	.spec-close:hover { color: var(--color-text); }
	.spec-form {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		padding: var(--space-6);
		overflow-y: auto;
	}
	.spec-field {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}
	.spec-field-grow { flex: 1; }
	.spec-field label {
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--color-text-secondary);
	}
	.spec-field input, .spec-field textarea {
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--color-text);
		background: var(--color-surface);
	}
	.spec-field textarea { min-height: 150px; resize: vertical; }
	.spec-field input:focus, .spec-field textarea:focus {
		outline: none;
		border-color: var(--color-accent);
		box-shadow: 0 0 0 2px var(--color-accent-muted);
	}
	.spec-llm {
		width: 320px;
		min-width: 280px;
	}
	.spec-actions {
		display: flex;
		gap: var(--space-3);
		padding-top: var(--space-2);
	}
	.spec-save {
		padding: var(--space-2) var(--space-6);
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: oklch(0.97 0.005 250);
		border: 1px solid;
		border-radius: var(--radius-xs);
		cursor: pointer;
		transition: opacity var(--duration-fast) ease;
	}
	.spec-save:hover { opacity: 0.9; }
	.spec-save:disabled { opacity: 0.5; cursor: not-allowed; }
	.spec-cancel {
		padding: var(--space-2) var(--space-4);
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--color-text-secondary);
		background: transparent;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		cursor: pointer;
	}
	.spec-cancel:hover { border-color: var(--color-border-strong); color: var(--color-text); }
</style>
