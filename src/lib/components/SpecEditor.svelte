<script lang="ts">
	import type { SpecType } from '$lib/types';
	import LLMSidebar from './LLMSidebar.svelte';
	import { X, FileText, Layers, CheckSquare, Plus } from 'lucide-svelte';

	interface Props {
		open: boolean;
		projectId: number;
		specType: SpecType | 'task';
		onclose: () => void;
		onsave: (data: { title: string; description: string; content: string; type: SpecType | 'task'; priority: string; featureId?: number | null; parentId?: number | null }) => void;
		tagId: number;
	}

	let { open, projectId, specType, onclose, onsave, tagId }: Props = $props();

	let title = $state('');
	let description = $state('');
	let content = $state('');
	let priority = $state('medium');
	let selectedFeatureId = $state<string>('');
	let selectedPrdId = $state<string>('');

	let features = $state<any[]>([]);
	let prds = $state<any[]>([]);
	let showInlineFeature = $state(false);
	let showInlinePrd = $state(false);
	let inlineFeatureName = $state('');
	let inlinePrdName = $state('');
	let creatingInline = $state(false);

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

	$effect(() => {
		if (open) {
			loadLinkableSpecs();
		}
	});

	async function loadLinkableSpecs() {
		if (specType === 'task') {
			const res = await fetch(`/api/projects/${projectId}/specs?type=feature`);
			features = await res.json();
		} else if (specType === 'feature') {
			const res = await fetch(`/api/projects/${projectId}/specs?type=prd`);
			prds = await res.json();
		}
	}

	async function createInlineFeature() {
		if (!inlineFeatureName.trim()) return;
		creatingInline = true;
		const res = await fetch(`/api/projects/${projectId}/specs`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ title: inlineFeatureName.trim(), description: '', content: '', type: 'feature' })
		});
		const spec = await res.json();
		features = [...features, spec];
		selectedFeatureId = String(spec.id);
		inlineFeatureName = '';
		showInlineFeature = false;
		creatingInline = false;
	}

	async function createInlinePrd() {
		if (!inlinePrdName.trim()) return;
		creatingInline = true;
		const res = await fetch(`/api/projects/${projectId}/specs`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ title: inlinePrdName.trim(), description: '', content: '', type: 'prd' })
		});
		const spec = await res.json();
		prds = [...prds, spec];
		selectedPrdId = String(spec.id);
		inlinePrdName = '';
		showInlinePrd = false;
		creatingInline = false;
	}

	function handleSave() {
		if (!title.trim()) return;
		onsave({
			title,
			description,
			content,
			type: specType,
			priority,
			featureId: selectedFeatureId ? Number(selectedFeatureId) : null,
			parentId: selectedPrdId ? Number(selectedPrdId) : null
		});
		resetForm();
	}

	function handleClose() {
		resetForm();
		onclose();
	}

	function resetForm() {
		title = '';
		description = '';
		content = '';
		priority = 'medium';
		selectedFeatureId = '';
		selectedPrdId = '';
		showInlineFeature = false;
		showInlinePrd = false;
		inlineFeatureName = '';
		inlinePrdName = '';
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
					{#if specType === 'task'}
						<div class="spec-field">
							<label>Feature</label>
							<div class="link-row">
								<select bind:value={selectedFeatureId} class="link-select">
									<option value="">No feature</option>
									{#each features as f}
										<option value={String(f.id)}>{f.title}</option>
									{/each}
								</select>
								<button class="link-add-btn" onclick={() => showInlineFeature = true} title="Create new feature">
									<Plus size={14} />
								</button>
							</div>
							{#if showInlineFeature}
								<div class="inline-create">
									<input
										type="text"
										placeholder="Feature name"
										bind:value={inlineFeatureName}
										onkeydown={(e) => e.key === 'Enter' && createInlineFeature()}
									/>
									<button class="inline-confirm" onclick={createInlineFeature} disabled={!inlineFeatureName.trim() || creatingInline}>
										{creatingInline ? '...' : 'Add'}
									</button>
									<button class="inline-cancel" onclick={() => { showInlineFeature = false; inlineFeatureName = ''; }}>Cancel</button>
								</div>
							{/if}
						</div>
					{/if}
					{#if specType === 'feature'}
						<div class="spec-field">
							<label>PRD</label>
							<div class="link-row">
								<select bind:value={selectedPrdId} class="link-select">
									<option value="">No PRD</option>
									{#each prds as p}
										<option value={String(p.id)}>{p.title}</option>
									{/each}
								</select>
								<button class="link-add-btn" onclick={() => showInlinePrd = true} title="Create new PRD">
									<Plus size={14} />
								</button>
							</div>
							{#if showInlinePrd}
								<div class="inline-create">
									<input
										type="text"
										placeholder="PRD name"
										bind:value={inlinePrdName}
										onkeydown={(e) => e.key === 'Enter' && createInlinePrd()}
									/>
									<button class="inline-confirm" onclick={createInlinePrd} disabled={!inlinePrdName.trim() || creatingInline}>
										{creatingInline ? '...' : 'Add'}
									</button>
									<button class="inline-cancel" onclick={() => { showInlinePrd = false; inlinePrdName = ''; }}>Cancel</button>
								</div>
							{/if}
						</div>
					{/if}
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
	.link-row {
		display: flex;
		gap: var(--space-2);
		align-items: center;
	}
	.link-select {
		flex: 1;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--color-text);
		background: var(--color-surface);
	}
	.link-select:focus {
		outline: none;
		border-color: var(--color-accent);
	}
	.link-add-btn {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		height: 32px;
		border: 1px dashed var(--color-border);
		border-radius: var(--radius-xs);
		background: transparent;
		color: var(--color-text-tertiary);
		cursor: pointer;
		transition: all var(--duration-fast) ease;
		flex-shrink: 0;
	}
	.link-add-btn:hover {
		border-color: var(--color-accent);
		color: var(--color-accent);
		background: var(--color-accent-muted);
	}
	.inline-create {
		display: flex;
		gap: var(--space-2);
		align-items: center;
		margin-top: var(--space-1);
	}
	.inline-create input {
		flex: 1;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-accent);
		border-radius: var(--radius-xs);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--color-text);
		background: var(--color-surface);
	}
	.inline-create input:focus {
		outline: none;
		box-shadow: 0 0 0 2px var(--color-accent-muted);
	}
	.inline-confirm {
		padding: var(--space-2) var(--space-3);
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		background: var(--color-accent);
		color: oklch(0.97 0.005 250);
		border: 1px solid var(--color-accent);
		border-radius: var(--radius-xs);
		cursor: pointer;
	}
	.inline-confirm:disabled { opacity: 0.5; cursor: not-allowed; }
	.inline-cancel {
		padding: var(--space-2) var(--space-3);
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		background: transparent;
		color: var(--color-text-secondary);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		cursor: pointer;
	}
	.inline-cancel:hover { border-color: var(--color-border-strong); color: var(--color-text); }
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