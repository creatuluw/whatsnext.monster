<script lang="ts">
	import { X, Sparkles, FileText, Layers, CheckSquare, Send, MessageSquare, BarChart3, CircleDot, FolderSearch } from 'lucide-svelte';
	import { renderMarkdown } from '$lib/markdown';
	import { browser } from '$app/environment';

	let {
		projectId,
		editType = $bindable(),
		editId = $bindable(),
		editOpen = $bindable(false),
		onsave
	}: {
		projectId: number;
		editType?: 'project-info' | 'prd' | 'feature' | 'task';
		editId?: number;
		editOpen?: boolean;
		onsave?: () => void;
	} = $props();

	let loading = $state(false);
	let saving = $state(false);

	let title = $state('');
	let description = $state('');
	let content = $state('');
	let status = $state('');
	let priority = $state('');
	let details = $state('');
	let testStrategy = $state('');

	let vision = $state('');
	let targetUsers = $state('');
	let problemStatement = $state('');
	let keyBenefits = $state('');
	let techStack = $state('');
	let successMetrics = $state('');
	let competitors = $state('');
	let constraints = $state('');

	let llmOpen = $state(false);
	let llmMessages: { role: 'user' | 'assistant'; content: string }[] = $state([]);
	let llmInput = $state('');
	let llmLoading = $state(false);
	let llmMode = $state<'assist' | 'rewrite' | 'analyze' | 'generate-project-info'>('assist');
	let llmTicker = $state('');

	let BirdsFlockingModule: any = $state(null);
	let birdsLoading = $state(false);

	async function loadBirdsModule() {
		if (BirdsFlockingModule || birdsLoading || !browser) return;
		birdsLoading = true;
		try {
			const mod = await import('./BirdsFlocking.svelte');
			BirdsFlockingModule = mod.default;
		} catch {
			// three.js not available
		}
		birdsLoading = false;
	}

	$effect(() => {
		if (llmLoading && !BirdsFlockingModule && !birdsLoading) {
			loadBirdsModule();
		}
	});

	const typeConfig: Record<string, { icon: any; label: string; color: string }> = {
		'project-info': { icon: CircleDot, label: 'Project Info', color: 'oklch(0.65 0.18 55)' },
		prd: { icon: FileText, label: 'PRD', color: 'var(--color-spec-prd)' },
		feature: { icon: Layers, label: 'Feature', color: 'var(--color-spec-feature)' },
		task: { icon: CheckSquare, label: 'Task', color: 'var(--color-spec-task)' },
	};

	let config = $derived(typeConfig[editType || 'prd'] || typeConfig.prd);
	let llmContext = $derived(editType === 'project-info'
		? `Vision: ${vision}\n\nTarget Users: ${targetUsers}\n\nProblem Statement: ${problemStatement}\n\nKey Benefits: ${keyBenefits}\n\nTech Stack: ${techStack}\n\nSuccess Metrics: ${successMetrics}\n\nCompetitors: ${competitors}\n\nConstraints: ${constraints}`
		: `Title: ${title}\n\nDescription: ${description}\n\n${editType !== 'task' ? `Content:\n${content}` : `Details: ${details}\n\nTest Strategy: ${testStrategy}`}`);

	$effect(() => {
		if (editOpen && editType && editId) {
			loadItem(editType, editId);
		}
	});

	async function loadItem(type: 'project-info' | 'prd' | 'feature' | 'task', id: number) {
		loading = true;
		llmOpen = false;
		llmMessages = [];
		try {
			if (type === 'project-info') {
				const res = await fetch(`/api/projects/${projectId}/project-info`);
				const data = await res.json();
				if (data) {
					vision = data.vision || '';
					targetUsers = data.targetUsers || '';
					problemStatement = data.problemStatement || '';
					keyBenefits = data.keyBenefits || '';
					techStack = data.techStack || '';
					successMetrics = data.successMetrics || '';
					competitors = data.competitors || '';
					constraints = data.constraints || '';
				} else {
					vision = ''; targetUsers = ''; problemStatement = '';
					keyBenefits = ''; techStack = ''; successMetrics = '';
					competitors = ''; constraints = '';
				}
				title = 'Project Info';
				description = problemStatement;
				content = ''; status = ''; priority = '';
				details = ''; testStrategy = '';
			} else if (type === 'prd' || type === 'feature') {
				const res = await fetch(`/api/projects/${projectId}/specs/${id}`);
				const spec = await res.json();
				title = spec.title || '';
				description = spec.description || '';
				content = spec.content || '';
				status = spec.status || 'draft';
				priority = '';
				details = '';
				testStrategy = '';
			} else {
				const res = await fetch(`/api/projects/${projectId}/tasks/${id}`);
				const task = await res.json();
				title = task.title || '';
				description = task.description || '';
				content = '';
				status = task.status || 'pending';
				priority = task.priority || 'medium';
				details = task.details || '';
				testStrategy = task.testStrategy || '';
			}
		} catch (e) {
			console.error('Failed to load item:', e);
		}
		loading = false;
	}

	async function handleSave() {
		if (!editType || saving) return;
		if (editType !== 'project-info' && !editId) return;
		saving = true;
		try {
			if (editType === 'project-info') {
				await fetch(`/api/projects/${projectId}/project-info`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ vision, targetUsers, problemStatement, keyBenefits, techStack, successMetrics, competitors, constraints })
				});
			} else if (editType === 'prd' || editType === 'feature') {
				await fetch(`/api/projects/${projectId}/specs/${editId}`, {
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ title, description, content, status })
				});
			} else {
				await fetch(`/api/projects/${projectId}/tasks/${editId}`, {
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ title, description, status, priority, details, testStrategy })
				});
			}
		} catch (e) {
			console.error('Failed to save:', e);
		}
		saving = false;
		editOpen = false;
		llmOpen = false;
		onsave?.();
	}

	function handleClose() {
		editOpen = false;
		llmOpen = false;
	}

	function toggleLLM() {
		llmOpen = !llmOpen;
		if (!llmOpen) return;
		llmMessages = [];
		llmInput = '';
		if (editType === 'project-info') {
			llmMode = 'generate-project-info';
		} else {
			llmMode = 'assist';
		}
	}

	async function sendLLM() {
		if (!llmInput.trim() || llmLoading) return;
		const msg = llmInput.trim();
		llmInput = '';
		llmMessages = [...llmMessages, { role: 'user', content: msg }];
		llmLoading = true;
		try {
			const res = await fetch(`/api/projects/${projectId}/llm-chat`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					message: msg,
					context: llmContext,
					mode: llmMode,
					specType: editType === 'project-info' ? 'project-info' : undefined,
					chatHistory: llmMessages.slice(0, -1)
				})
			});
			const data = await res.json();
			llmMessages = [...llmMessages, { role: 'assistant', content: data.response }];
		} catch {
			llmMessages = [...llmMessages, { role: 'assistant', content: 'Error: Could not get response.' }];
		}
		llmLoading = false;
	}

	async function generateProjectInfo() {
		llmMode = 'generate-project-info';
		llmMessages = [];
		llmLoading = true;
		try {
			const res = await fetch(`/api/projects/${projectId}/llm-chat`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					message: 'I want to define my project information. Please guide me through it.',
					context: llmContext,
					mode: 'generate-project-info'
				})
			});
			const data = await res.json();
			llmMessages = [...llmMessages, { role: 'assistant', content: data.response }];
		} catch {
			llmMessages = [...llmMessages, { role: 'assistant', content: 'Error: Could not get response.' }];
		}
		llmLoading = false;
	}

	async function analyzeCodebase() {
		llmMode = 'generate-project-info';
		llmMessages = [];
		llmLoading = true;
		llmTicker = 'Preparing codebase analysis...';
		llmMessages = [...llmMessages, { role: 'user' as const, content: 'Analyze the existing codebase and extract project information.' }];
		try {
			const res = await fetch(`/api/projects/${projectId}/analyze-codebase`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' }
			});
			if (!res.ok) {
				const data = await res.json().catch(() => ({}));
				llmMessages = [...llmMessages, { role: 'assistant' as const, content: `Error: ${data.message || 'Could not analyze codebase.'}` }];
				llmLoading = false;
				llmTicker = '';
				return;
			}
			const reader = res.body?.getReader();
			if (!reader) {
				llmMessages = [...llmMessages, { role: 'assistant' as const, content: 'Error: No response stream.' }];
				llmLoading = false;
				llmTicker = '';
				return;
			}
			const decoder = new TextDecoder();
			let fullText = '';
			let buffer = '';
			while (true) {
				const { done, value } = await reader.read();
				if (done) break;
				const chunk = decoder.decode(value, { stream: true });
				fullText += chunk;
				buffer += chunk;
				const statusLines = buffer.match(/___STATUS___([^\n]*)/g);
				if (statusLines) {
					const lastStatus = statusLines[statusLines.length - 1];
					llmTicker = lastStatus.replace('___STATUS___', '').trim();
				}
				const lastNewline = buffer.lastIndexOf('\n');
				if (lastNewline > -1) {
					buffer = buffer.slice(lastNewline + 1);
				}
			}
			llmMessages = [...llmMessages, { role: 'assistant' as const, content: fullText }];
			applyLLMResponse(fullText);
		} catch {
			llmMessages = [...llmMessages, { role: 'assistant' as const, content: 'Error: Could not connect to analysis endpoint.' }];
		}
		llmLoading = false;
		llmTicker = '';
	}

	async function quickAction(action: 'rewrite' | 'analyze') {
		if (!llmContext.trim()) return;
		llmMode = action;
		const msg = action === 'rewrite' ? 'Rewrite this to be clearer and more detailed' : 'Analyze this and provide feedback';
		llmMessages = [...llmMessages, { role: 'user', content: msg }];
		llmLoading = true;
		try {
			const res = await fetch(`/api/projects/${projectId}/llm-chat`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ message: msg, context: llmContext, mode: action })
			});
			const data = await res.json();
			llmMessages = [...llmMessages, { role: 'assistant', content: data.response }];
		} catch {
			llmMessages = [...llmMessages, { role: 'assistant', content: 'Error: Could not get response.' }];
		}
		llmLoading = false;
		llmMode = 'assist';
	}

	function applyLLMResponse(msgContent: string) {
		if (editType === 'project-info') {
			const infoMatch = msgContent.match(/PROJECT_INFO_START([\s\S]*?)PROJECT_INFO_END/);
			if (infoMatch) {
				const text = infoMatch[1].trim();
				const fields: [string, (v: string) => void][] = [
					['VISION', (v) => vision = v],
					['TARGET_USERS', (v) => targetUsers = v],
					['PROBLEM_STATEMENT', (v) => problemStatement = v],
					['KEY_BENEFITS', (v) => keyBenefits = v],
					['TECH_STACK', (v) => techStack = v],
					['SUCCESS_METRICS', (v) => successMetrics = v],
					['COMPETITORS', (v) => competitors = v],
					['CONSTRAINTS', (v) => constraints = v],
				];
				for (const [key, setter] of fields) {
					const m = text.match(new RegExp(`${key}:\\s*([\\s\\S]*?)(?=\\n[A-Z_]+:|$)`));
					if (m) setter(m[1].trim());
				}
			} else {
				problemStatement = msgContent;
			}
		} else if (editType === 'task') {
			details = msgContent;
		} else {
			content = msgContent;
		}
	}
</script>

{#if editOpen}
	<div class="edrawer-backdrop" onclick={handleClose} role="presentation" onkeydown={(e) => { if (e.key === 'Escape') handleClose(); }}>
		<div class="edrawer-container" onclick={(e: MouseEvent) => e.stopPropagation()} role="presentation">
			<div class="edrawer-edit" class:edrawer-edit-shifted={llmOpen}>
				<div class="edrawer-header">
					<div class="edrawer-header-left">
						<h2 class="edrawer-title">{title || 'Loading...'}</h2>
						<div class="edrawer-type-badge" style="background: {config.color}20; color: {config.color}; border-color: {config.color}40;">
							{#if config.icon}
								<svelte:component this={config.icon} size={12} />
							{/if}
							{config.label}
						</div>
					</div>
					<div class="edrawer-header-actions">
						<button class="edrawer-llm-btn" class:active={llmOpen} onclick={toggleLLM} title="AI Assistant" aria-label="Toggle AI Assistant">
							<Sparkles size={14} />
						</button>
						<button class="edrawer-close" onclick={handleClose} aria-label="Close drawer">
							<X size={16} />
						</button>
					</div>
				</div>

				{#if loading}
					<div class="edrawer-body">
						<div class="edrawer-loading">Loading...</div>
					</div>
				{:else}
					<div class="edrawer-body">
						{#if editType === 'project-info'}
							<div class="edrawer-field">
								<label class="edrawer-label" for="edrawer-vision">Vision</label>
								<input id="edrawer-vision" type="text" class="edrawer-input" bind:value={vision} placeholder="What is the project's long-term vision?" />
							</div>
							<div class="edrawer-field">
								<label class="edrawer-label" for="edrawer-problem">Problem Statement</label>
								<textarea id="edrawer-problem" class="edrawer-textarea edrawer-textarea-sm" bind:value={problemStatement} placeholder="What problem does this project solve?"></textarea>
							</div>
							<div class="edrawer-field">
								<label class="edrawer-label" for="edrawer-target-users">Target Users</label>
								<input id="edrawer-target-users" type="text" class="edrawer-input" bind:value={targetUsers} placeholder="Who are the primary users?" />
							</div>
							<div class="edrawer-field">
								<label class="edrawer-label" for="edrawer-key-benefits">Key Benefits</label>
								<textarea id="edrawer-key-benefits" class="edrawer-textarea edrawer-textarea-sm" bind:value={keyBenefits} placeholder="What are the main benefits for users?"></textarea>
							</div>
							<div class="edrawer-field">
								<label class="edrawer-label" for="edrawer-tech-stack">Tech Stack</label>
								<input id="edrawer-tech-stack" type="text" class="edrawer-input" bind:value={techStack} placeholder="Technologies, frameworks, tools" />
							</div>
							<div class="edrawer-field">
								<label class="edrawer-label" for="edrawer-success">Success Metrics</label>
								<textarea id="edrawer-success" class="edrawer-textarea edrawer-textarea-sm" bind:value={successMetrics} placeholder="How will success be measured?"></textarea>
							</div>
							<div class="edrawer-field">
								<label class="edrawer-label" for="edrawer-competitors">Competitors</label>
								<input id="edrawer-competitors" type="text" class="edrawer-input" bind:value={competitors} placeholder="Existing alternatives or competitors" />
							</div>
							<div class="edrawer-field">
								<label class="edrawer-label" for="edrawer-constraints">Constraints</label>
								<textarea id="edrawer-constraints" class="edrawer-textarea edrawer-textarea-sm" bind:value={constraints} placeholder="Technical, business, or resource constraints"></textarea>
							</div>
						{:else if editType === 'prd' || editType === 'feature'}
							<div class="edrawer-field">
								<label class="edrawer-label" for="edrawer-title">Title</label>
								<input id="edrawer-title" type="text" class="edrawer-input" bind:value={title} placeholder="Title" />
							</div>
							<div class="edrawer-field">
								<label class="edrawer-label" for="edrawer-desc">Description</label>
								<input id="edrawer-desc" type="text" class="edrawer-input" bind:value={description} placeholder="Brief description" />
							</div>
							<div class="edrawer-field">
								<label class="edrawer-label" for="edrawer-status">Status</label>
								<select id="edrawer-status" class="edrawer-select" bind:value={status}>
									<option value="draft">Draft</option>
									<option value="review">Review</option>
									<option value="approved">Approved</option>
									<option value="broken-down">Broken Down</option>
								</select>
							</div>
							<div class="edrawer-field edrawer-field-grow">
								<label class="edrawer-label" for="edrawer-content">Content</label>
								<textarea id="edrawer-content" class="edrawer-textarea" bind:value={content} placeholder="Spec content..."></textarea>
							</div>
						{:else}
							<div class="edrawer-field-row">
								<div class="edrawer-field">
									<label class="edrawer-label" for="edrawer-task-status">Status</label>
									<select id="edrawer-task-status" class="edrawer-select" bind:value={status}>
										<option value="pending">Pending</option>
										<option value="in-progress">In Progress</option>
										<option value="review">Review</option>
										<option value="done">Done</option>
										<option value="deferred">Deferred</option>
										<option value="cancelled">Cancelled</option>
									</select>
								</div>
								<div class="edrawer-field">
									<label class="edrawer-label" for="edrawer-priority">Priority</label>
									<select id="edrawer-priority" class="edrawer-select" bind:value={priority}>
										<option value="high">High</option>
										<option value="medium">Medium</option>
										<option value="low">Low</option>
									</select>
								</div>
							</div>
							<div class="edrawer-field edrawer-field-grow">
								<label class="edrawer-label" for="edrawer-details">Details</label>
								<textarea id="edrawer-details" class="edrawer-textarea" bind:value={details} placeholder="Implementation details..."></textarea>
							</div>
							<div class="edrawer-field">
								<label class="edrawer-label" for="edrawer-test">Test Strategy</label>
								<textarea id="edrawer-test" class="edrawer-textarea edrawer-textarea-sm" bind:value={testStrategy} placeholder="How to test this..."></textarea>
							</div>
						{/if}
					</div>

					<div class="edrawer-footer">
						<button class="edrawer-btn edrawer-btn-cancel" onclick={handleClose}>Cancel</button>
						<button class="edrawer-btn edrawer-btn-save" style="background: {config.color}; border-color: {config.color};" onclick={handleSave} disabled={editType !== 'project-info' && (!title.trim() || saving)}>
							{saving ? 'Saving...' : 'Save'}
						</button>
					</div>
				{/if}
			</div>

			{#if llmOpen}
				<div class="edrawer-llm">
					{#if llmLoading}
						<div class="edrawer-birds-bg">
							{#if BirdsFlockingModule}
								<BirdsFlockingModule />
							{/if}
						</div>
					{/if}
					<div class="edrawer-llm-header">
						<span class="edrawer-llm-title"><Sparkles size={14} /> AI Assistant</span>
						<div class="edrawer-llm-modes">
							{#if editType === 'project-info'}
								<button class="llm-mode-btn active" onclick={generateProjectInfo} title="Guide me" aria-label="Generate project info">
									<Sparkles size={12} />
								</button>
							{:else}
								<button class="llm-mode-btn" class:active={llmMode === 'assist'} onclick={() => llmMode = 'assist'} title="Chat" aria-label="Chat mode">
									<MessageSquare size={12} />
								</button>
								<button class="llm-mode-btn" onclick={() => quickAction('rewrite')} title="Rewrite" aria-label="Rewrite">
									<Sparkles size={12} />
								</button>
								<button class="llm-mode-btn" onclick={() => quickAction('analyze')} title="Analyze" aria-label="Analyze">
									<BarChart3 size={12} />
								</button>
							{/if}
						</div>
					</div>
					<div class="edrawer-llm-messages">
						{#if llmMessages.length === 0}
							<div class="edrawer-llm-empty">
								{#if editType === 'project-info'}
									<p>Let the AI guide you through defining your project information, or analyze an existing codebase.</p>
									<div class="edrawer-llm-quick">
										<button class="llm-quick-btn" onclick={generateProjectInfo}>
											<Sparkles size={11} /> Guide Me
										</button>
										<button class="llm-quick-btn" onclick={analyzeCodebase}>
											<FolderSearch size={11} /> Analyze Codebase
										</button>
									</div>
								{:else}
									<p>Ask for rewrites, analysis, or feedback.</p>
									<div class="edrawer-llm-quick">
										<button class="llm-quick-btn" onclick={() => quickAction('rewrite')}>
											<Sparkles size={11} /> Rewrite
										</button>
										<button class="llm-quick-btn" onclick={() => quickAction('analyze')}>
											<BarChart3 size={11} /> Analyze
										</button>
									</div>
								{/if}
							</div>
						{/if}
						{#each llmMessages as msg}
							<div class="edrawer-llm-msg {msg.role}">
								<div class="llm-msg-header">
									<span class="llm-msg-role">{msg.role === 'user' ? 'You' : 'AI'}</span>
									{#if msg.role === 'assistant'}
										<button class="llm-apply-btn" onclick={() => applyLLMResponse(msg.content)} title="Apply to content">
											Apply
										</button>
									{/if}
								</div>
								{#if msg.role === 'user'}
									<p>{msg.content}</p>
								{:else}
									<div class="ellm-md">{@html renderMarkdown(msg.content)}</div>
								{/if}
							</div>
						{/each}
						{#if llmLoading}
							<div class="edrawer-llm-msg assistant">
								<span class="llm-msg-role">AI</span>
								<p class="typing">{llmTicker || 'Thinking...'}</p>
							</div>
						{/if}
					</div>
					<div class="edrawer-llm-input">
						<input
							type="text"
							placeholder="Type your message..."
							bind:value={llmInput}
							onkeydown={(e) => { if (e.key === 'Enter') sendLLM(); }}
							disabled={llmLoading}
						/>
						<button class="llm-send-btn" onclick={sendLLM} disabled={llmLoading || !llmInput.trim()} aria-label="Send message">
							<Send size={14} />
						</button>
					</div>
				</div>
			{/if}
		</div>
	</div>
{/if}

<style>
	.edrawer-backdrop {
		position: fixed;
		inset: 0;
		z-index: 1000;
		display: flex;
		justify-content: flex-end;
		background: oklch(0.14 0.01 250 / 0.6);
		backdrop-filter: blur(4px);
		-webkit-backdrop-filter: blur(4px);
		animation: fadeIn var(--duration-fast) ease both;
	}

	@keyframes fadeIn {
		from { opacity: 0; }
		to { opacity: 1; }
	}

	.edrawer-container {
		display: flex;
		height: 100%;
		animation: slideInRight var(--duration-slow) var(--ease-out-expo) both;
	}

	@keyframes slideInRight {
		from { transform: translateX(100%); }
		to { transform: translateX(0); }
	}

	.edrawer-edit {
		display: flex;
		flex-direction: column;
		width: 30vw;
		min-width: 340px;
		max-width: 90vw;
		height: 100%;
		background: var(--color-surface);
		border-left: 1px solid var(--color-border);
		box-shadow: var(--shadow-lg);
		transition: margin-right var(--duration-slow) var(--ease-out-expo);
	}

	.edrawer-edit-shifted {
		margin-right: 0;
	}

	.edrawer-llm {
		position: relative;
		display: flex;
		flex-direction: column;
		width: 30vw;
		min-width: 300px;
		max-width: 90vw;
		height: 100%;
		background: var(--color-surface);
		border-left: 1px solid var(--color-border);
		box-shadow: -4px 0 16px oklch(0 0 0 / 0.1);
		animation: llmSlideIn var(--duration-slow) var(--ease-out-expo) both;
		overflow: visible;
	}

	.edrawer-birds-bg {
		position: absolute;
		inset: 0;
		opacity: 0.12;
		pointer-events: none;
		z-index: 0;
	}

	@keyframes llmSlideIn {
		from { transform: translateX(100%); }
		to { transform: translateX(0); }
	}

	.edrawer-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-3) var(--gutter);
		border-bottom: 1px solid var(--color-border);
		flex-shrink: 0;
	}

	.edrawer-header-left {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-width: 0;
		flex: 1;
	}

	.edrawer-header-actions {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		flex-shrink: 0;
	}

	.edrawer-type-badge {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 2px var(--space-2);
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		border: 1px solid;
		border-radius: var(--radius-xs);
		flex-shrink: 0;
	}

	.edrawer-title {
		font-family: var(--font-display);
		font-size: var(--text-md);
		font-weight: 600;
		letter-spacing: -0.01em;
		color: var(--color-text);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		min-width: 0;
	}

	.edrawer-llm-btn {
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
		transition: all var(--duration-fast) ease;
	}

	.edrawer-llm-btn:hover,
	.edrawer-llm-btn.active {
		color: var(--color-accent);
		border-color: var(--color-accent);
		background: var(--color-accent-muted);
	}

	.edrawer-close {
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
		transition: color var(--duration-fast) ease, border-color var(--duration-fast) ease, background var(--duration-fast) ease;
	}

	.edrawer-close:hover {
		color: var(--color-text);
		border-color: var(--color-border-strong);
		background: var(--color-surface-sunken);
	}

	.edrawer-close:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 1px;
	}

	.edrawer-body {
		padding: var(--space-6);
		flex: 1;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.edrawer-loading {
		text-align: center;
		padding: var(--space-8);
		font-family: var(--font-mono);
		color: var(--color-text-tertiary);
		font-size: var(--text-sm);
	}

	.edrawer-field {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
	}

	.edrawer-field-grow {
		flex: 1;
	}

	.edrawer-field-row {
		display: flex;
		gap: var(--space-3);
	}

	.edrawer-field-row > .edrawer-field {
		flex: 1;
	}

	.edrawer-label {
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--color-text-secondary);
	}

	.edrawer-input,
	.edrawer-select {
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--color-text);
		background: var(--color-surface);
		transition: border-color var(--duration-fast) ease, box-shadow var(--duration-fast) ease;
	}

	.edrawer-input:focus,
	.edrawer-select:focus {
		outline: none;
		border-color: var(--color-accent);
		box-shadow: 0 0 0 2px var(--color-accent-muted);
	}

	.edrawer-textarea {
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--color-text);
		background: var(--color-surface);
		min-height: 150px;
		resize: vertical;
		flex: 1;
		transition: border-color var(--duration-fast) ease, box-shadow var(--duration-fast) ease;
	}

	.edrawer-textarea:focus {
		outline: none;
		border-color: var(--color-accent);
		box-shadow: 0 0 0 2px var(--color-accent-muted);
	}

	.edrawer-textarea-sm {
		min-height: 80px;
	}

	.edrawer-field-grow .edrawer-textarea {
		display: flex;
	}

	.edrawer-footer {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: var(--space-3);
		padding: var(--space-4) var(--space-6);
		border-top: 1px dashed var(--color-border);
		flex-shrink: 0;
	}

	.edrawer-btn {
		padding: var(--space-2) var(--space-4);
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		border: 1px solid;
		border-radius: var(--radius-xs);
		cursor: pointer;
		transition: opacity var(--duration-fast) ease, border-color var(--duration-fast) ease, color var(--duration-fast) ease;
	}

	.edrawer-btn-cancel {
		background: transparent;
		color: var(--color-text-secondary);
		border-color: var(--color-border);
	}

	.edrawer-btn-cancel:hover {
		border-color: var(--color-border-strong);
		color: var(--color-text);
	}

	.edrawer-btn-save {
		color: oklch(0.97 0.005 250);
	}

	.edrawer-btn-save:hover {
		opacity: 0.9;
	}

	.edrawer-btn-save:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.edrawer-llm-header {
		position: relative;
		z-index: 1;
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: var(--space-3) var(--space-4);
		border-bottom: 1px solid var(--color-border);
		flex-shrink: 0;
	}

	.edrawer-llm-title {
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--color-accent);
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.edrawer-llm-modes {
		display: flex;
		gap: 2px;
	}

	.llm-mode-btn {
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
		transition: all var(--duration-fast) ease;
	}

	.llm-mode-btn:hover,
	.llm-mode-btn.active {
		color: var(--color-accent);
		border-color: var(--color-accent);
		background: var(--color-accent-muted);
	}

	.edrawer-llm-messages {
		position: relative;
		z-index: 1;
		flex: 1;
		overflow-y: auto;
		padding: var(--space-3);
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.edrawer-llm-empty {
		text-align: center;
		padding: var(--space-8) var(--space-4);
		color: var(--color-text-tertiary);
		font-size: var(--text-sm);
	}

	.edrawer-llm-quick {
		display: flex;
		gap: var(--space-2);
		justify-content: center;
		margin-top: var(--space-4);
	}

	.llm-quick-btn {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: var(--space-1) var(--space-3);
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		background: var(--color-surface-sunken);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		cursor: pointer;
		color: var(--color-text-secondary);
		transition: all var(--duration-fast) ease;
	}

	.llm-quick-btn:hover {
		border-color: var(--color-accent);
		color: var(--color-accent);
	}

	.edrawer-llm-msg {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-xs);
		font-size: var(--text-sm);
		line-height: var(--leading-relaxed, 1.6);
	}

	.edrawer-llm-msg.user {
		background: var(--color-accent-muted);
		border: 1px solid oklch(0.86 0.03 250);
	}

	.edrawer-llm-msg.assistant {
		background: var(--color-surface-raised);
		border: 1px solid var(--color-border);
	}

	.llm-msg-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 2px;
	}

	.llm-msg-role {
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--color-text-tertiary);
	}

	.llm-apply-btn {
		font-family: var(--font-display);
		font-size: 8px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		padding: 1px 6px;
		background: var(--color-accent-muted);
		color: var(--color-accent);
		border: 1px solid var(--color-accent-muted);
		border-radius: var(--radius-xs);
		cursor: pointer;
		transition: all var(--duration-fast) ease;
	}

	.llm-apply-btn:hover {
		background: var(--color-accent);
		color: var(--color-text-on-accent);
		border-color: var(--color-accent);
	}

	.edrawer-llm-msg p {
		color: var(--color-text);
		white-space: pre-wrap;
		word-break: break-word;
		margin: 0;
	}

	.ellm-md { color: var(--color-text); word-break: break-word; }
	.ellm-md :global(p) { margin: 0 0 var(--space-2) 0; }
	.ellm-md :global(p:last-child) { margin-bottom: 0; }
	.ellm-md :global(ul), .ellm-md :global(ol) { padding-left: var(--space-4); margin: var(--space-1) 0; }
	.ellm-md :global(li) { margin: 2px 0; }
	.ellm-md :global(code) { font-family: var(--font-mono); font-size: 0.85em; background: var(--color-surface-sunken); padding: 1px 4px; border-radius: var(--radius-xs); }
	.ellm-md :global(pre) { background: var(--color-surface-sunken); padding: var(--space-2) var(--space-3); border-radius: var(--radius-xs); overflow-x: auto; margin: var(--space-2) 0; }
	.ellm-md :global(pre code) { background: none; padding: 0; }
	.ellm-md :global(strong) { font-weight: 600; }
	.ellm-md :global(h1), .ellm-md :global(h2), .ellm-md :global(h3), .ellm-md :global(h4) { font-family: var(--font-display); font-weight: 600; margin: var(--space-3) 0 var(--space-1) 0; letter-spacing: 0.02em; }
	.ellm-md :global(h1) { font-size: var(--text-md); }
	.ellm-md :global(h2) { font-size: var(--text-base); }
	.ellm-md :global(h3) { font-size: var(--text-sm); }
	.ellm-md :global(blockquote) { border-left: 3px solid var(--color-border); padding-left: var(--space-3); margin: var(--space-2) 0; color: var(--color-text-secondary); }
	.ellm-md :global(a) { color: var(--color-accent); text-decoration: underline; }
	.ellm-md :global(hr) { border: none; border-top: 1px solid var(--color-border); margin: var(--space-3) 0; }
	.ellm-md :global(table) { border-collapse: collapse; width: 100%; margin: var(--space-2) 0; font-size: var(--text-sm); }
	.ellm-md :global(th), .ellm-md :global(td) { border: 1px solid var(--color-border); padding: var(--space-1) var(--space-2); text-align: left; }
	.ellm-md :global(th) { background: var(--color-surface-sunken); font-weight: 600; }

	.typing {
		color: var(--color-text-tertiary) !important;
		font-style: italic;
	}

	.edrawer-llm-input {
		position: relative;
		z-index: 1;
		display: flex;
		gap: var(--space-2);
		padding: var(--space-3);
		border-top: 1px solid var(--color-border);
		flex-shrink: 0;
	}

	.edrawer-llm-input input {
		flex: 1;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--color-text);
		background: var(--color-surface);
	}

	.edrawer-llm-input input:focus {
		outline: none;
		border-color: var(--color-accent);
	}

	.llm-send-btn {
		width: 36px;
		height: 36px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--color-accent);
		color: var(--color-text-on-accent);
		border: none;
		border-radius: var(--radius-xs);
		cursor: pointer;
		transition: background var(--duration-fast) ease;
	}

	.llm-send-btn:hover {
		background: var(--color-accent-dark);
	}

	.llm-send-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	@media (max-width: 768px) {
		.edrawer-edit,
		.edrawer-llm {
			width: 95vw;
			min-width: 0;
		}
	}
</style>