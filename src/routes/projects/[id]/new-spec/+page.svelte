<script lang="ts">
	import { page } from '$app/stores';
	import { Send, FileText, Layers, Sparkles, Save, RotateCcw, ClipboardList } from 'lucide-svelte';
	import type { SpecType } from '$lib/types';

	let projectId: number = $derived(Number($page.params.id));
	let specTypeParam = $derived(new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '').get('type') || 'prd');
	let specType: SpecType = $derived(specTypeParam === 'feature' ? 'feature' : 'prd');

	let project: any = $state(null);
	let messages: { role: 'user' | 'assistant'; content: string }[] = $state([]);
	let input = $state('');
	let loading = $state(false);
	let streamingContent = $state('');
	let specTitle = $state('');
	let specDescription = $state('');
	let specContent = $state('');
	let saving = $state(false);
	let specGenerated = $state(false);
	let guidedMode = $state(false);

	const typeConfig = {
		prd: {
			label: 'PRD',
			color: 'var(--color-spec-prd)',
			icon: FileText,
			placeholder: 'Describe the product you want to build, or click Guided Mode...',
			suggestion: 'I want to build a project management tool for small teams'
		},
		feature: {
			label: 'Feature',
			color: 'var(--color-spec-feature)',
			icon: Layers,
			placeholder: 'Describe the feature you want to add, or click Guided Mode...',
			suggestion: 'I want to add a real-time collaboration feature'
		}
	};

	let config = $derived(typeConfig[specType]);

	interface ParsedOption {
		letter: string;
		text: string;
	}

	function parseOptions(text: string): ParsedOption[] {
		const options: ParsedOption[] = [];
		const regex = /^([A-Z])\)\s*(.+)$/gm;
		let match;
		while ((match = regex.exec(text)) !== null) {
			options.push({ letter: match[1], text: match[2].trim() });
		}
		return options;
	}

	function getLastAssistantMessage(): string {
		for (let i = messages.length - 1; i >= 0; i--) {
			if (messages[i].role === 'assistant') return messages[i].content;
		}
		return '';
	}

	let lastOptions: ParsedOption[] = $derived(parseOptions(getLastAssistantMessage()));

	$effect(() => {
		loadProject();
	});

	async function loadProject() {
		const res = await fetch(`/api/projects/${projectId}`);
		project = await res.json();
	}

	function parseSpecFromResponse(response: string): boolean {
		const startIdx = response.indexOf('SPEC_START');
		const endIdx = response.indexOf('SPEC_END');
		if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) return false;

		const specBlock = response.substring(startIdx + 'SPEC_START'.length, endIdx).trim();

		const titleMatch = specBlock.match(/^TITLE:\s*(.+)$/m);
		const descMatch = specBlock.match(/^DESCRIPTION:\s*(.+)$/m);
		const contentMatch = specBlock.match(/^CONTENT:\s*\n([\s\S]*)/);

		if (titleMatch) specTitle = titleMatch[1].trim();
		if (descMatch) specDescription = descMatch[1].trim();
		if (contentMatch) specContent = contentMatch[1].trim();

		specGenerated = true;
		return true;
	}

	async function send(messageText?: string) {
		const msg = (messageText || input).trim();
		if (!msg || loading) return;
		input = '';
		messages = [...messages, { role: 'user', content: msg }];
		loading = true;
		streamingContent = '';

		try {
			const res = await fetch(`/api/projects/${projectId}/llm-chat-stream`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					message: msg,
					context: project ? `Project: ${project.name}\n${project.description || ''}` : '',
					mode: 'generate-spec',
					specType,
					currentSpec: specContent,
					chatHistory: messages
				})
			});

			if (!res.ok || !res.body) {
				throw new Error('Stream failed');
			}

			const reader = res.body.getReader();
			const decoder = new TextDecoder();
			let accumulated = '';

			while (true) {
				const { done, value } = await reader.read();
				if (done) break;
				const chunk = decoder.decode(value, { stream: true });
				accumulated += chunk;
				streamingContent = accumulated;
				scrollToBottom();
			}

			const finalText = accumulated;
			parseSpecFromResponse(finalText);
			messages = [...messages, { role: 'assistant', content: finalText }];
		} catch {
			const errMsg = 'Error: Could not get response. Please check your AI provider settings.';
			streamingContent = errMsg;
			messages = [...messages, { role: 'assistant', content: errMsg }];
		}
		streamingContent = '';
		loading = false;
		scrollToBottom();
	}

	function selectOption(option: ParsedOption) {
		input = `${option.letter}) ${option.text}`;
		send(input);
	}

	function startGuided() {
		guidedMode = true;
		const m = specType === 'prd' ? 'I want to create a new PRD. Please ask me questions one at a time to help build it.' : 'I want to create a new feature spec. Please ask me questions one at a time to help build it.';
		send(m);
	}

	async function saveSpec() {
		if (!specTitle.trim() || saving) return;
		saving = true;
		try {
			await fetch(`/api/projects/${projectId}/specs`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: specTitle,
					description: specDescription,
					content: specContent,
					type: specType
				})
			});
			window.location.href = `/projects/${projectId}/backlog`;
		} catch {
			saving = false;
		}
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault();
			send();
		}
	}

	let messagesContainer: HTMLDivElement | undefined = $state();

	function scrollToBottom() {
		if (messagesContainer) {
			messagesContainer.scrollTop = messagesContainer.scrollHeight;
		}
	}

	$effect(() => {
		if (messagesContainer) {
			scrollToBottom();
		}
	});

	$effect(() => {
		if (streamingContent) {
			scrollToBottom();
		}
	});
</script>

<svelte:head>
	<title>New {config.label} - {project?.name || 'Project'}</title>
</svelte:head>

<div class="new-spec-page">
	<div class="spec-toolbar">
		<div class="toolbar-left">
			<div class="spec-type-badge" style="background: {config.color}20; color: {config.color}; border-color: {config.color}40;">
				<svelte:component this={config.icon} size={14} />
				New {config.label}
			</div>
			{#if project}
				<span class="project-name">{project.name}</span>
			{/if}
		</div>
		<div class="toolbar-right">
			{#if specGenerated}
				<button class="toolbar-btn secondary" onclick={() => { specTitle = ''; specDescription = ''; specContent = ''; specGenerated = false; }}>
					<RotateCcw size={13} />
					Reset Spec
				</button>
			{/if}
			<button class="toolbar-btn primary" style="background: {config.color}; border-color: {config.color};" onclick={saveSpec} disabled={!specTitle.trim() || saving}>
				<Save size={13} />
				{saving ? 'Saving...' : 'Save ' + config.label}
			</button>
		</div>
	</div>

	<div class="split-view">
		<div class="chat-panel">
			<div class="panel-header">
				<span class="panel-title"><Sparkles size={14} /> AI Assistant</span>
				<span class="panel-subtitle">Describe what you want to build</span>
			</div>
			<div class="chat-messages" bind:this={messagesContainer}>
				{#if messages.length === 0}
					<div class="chat-empty">
						<div class="empty-icon">
							<svelte:component this={config.icon} size={32} />
						</div>
						<h3>Create a New {config.label}</h3>
						<p>Chat with the AI to generate your {config.label.toLowerCase()}. Describe your vision, answer questions, and ask the AI to generate the spec when ready.</p>
						<div class="quick-start-actions">
							<button class="quick-start-btn primary" onclick={startGuided}>
								<ClipboardList size={12} />
								Guided Mode
							</button>
							<button class="quick-start-btn" onclick={() => { input = config.suggestion; send(config.suggestion); }}>
								<Sparkles size={12} />
								"{config.suggestion}"
							</button>
						</div>
					</div>
				{/if}
				{#each messages as msg, i}
					<div class="chat-msg {msg.role}">
						<span class="msg-role">{msg.role === 'user' ? 'You' : 'AI'}</span>
						<div class="msg-content">{msg.content}</div>
					</div>
					{#if msg.role === 'assistant' && !loading && parseOptions(msg.content).length > 0 && i === messages.length - 1}
						<div class="option-buttons">
							{#each parseOptions(msg.content) as opt}
								<button class="option-btn" onclick={() => selectOption(opt)}>
									<span class="option-letter">{opt.letter}</span>
									<span class="option-text">{opt.text}</span>
								</button>
							{/each}
						</div>
					{/if}
				{/each}
				{#if loading && streamingContent}
					<div class="chat-msg assistant">
						<span class="msg-role">AI</span>
						<div class="msg-content">{streamingContent}<span class="stream-cursor"></span></div>
					</div>
				{:else if loading}
					<div class="chat-msg assistant">
						<span class="msg-role">AI</span>
						<div class="msg-content typing">
							<span class="dot-pulse"></span>
							Thinking...
						</div>
					</div>
				{/if}
			</div>
			<div class="chat-input-area">
				{#if specGenerated}
					<div class="input-hint">
						<span>Spec generated! Edit on the right, or ask me to refine it further.</span>
						<button class="inline-btn" onclick={() => send('Update the spec based on our conversation')}>Refine</button>
					</div>
				{/if}
				<div class="input-row">
					<textarea
						placeholder={config.placeholder}
						bind:value={input}
						onkeydown={handleKeydown}
						disabled={loading}
						rows="1"
					></textarea>
					<button class="send-btn" onclick={() => send()} disabled={loading || !input.trim()}>
						<Send size={16} />
					</button>
				</div>
				<div class="input-actions">
					<button class="action-chip" onclick={() => send('Generate the spec based on our conversation')} disabled={loading || messages.length === 0}>
						<Sparkles size={11} /> Generate Spec
					</button>
				</div>
			</div>
		</div>

		<div class="spec-panel">
			<div class="panel-header">
				<span class="panel-title"><FileText size={14} /> {config.label} Preview</span>
				{#if specGenerated}
					<span class="panel-status">Generated</span>
				{:else}
					<span class="panel-status empty">Empty</span>
				{/if}
			</div>
			<div class="spec-editor">
				<div class="spec-field">
					<label>Title</label>
					<input
						type="text"
						placeholder="{config.label} title"
						bind:value={specTitle}
					/>
				</div>
				<div class="spec-field">
					<label>Description</label>
					<input
						type="text"
						placeholder="Brief description"
						bind:value={specDescription}
					/>
				</div>
				<div class="spec-field spec-field-grow">
					<label>Content</label>
					<textarea
						placeholder="The spec content will be generated by the AI as you chat. You can also edit it directly here."
						bind:value={specContent}
					></textarea>
				</div>
			</div>
		</div>
	</div>
</div>

<style>
	.new-spec-page {
		position: fixed;
		inset: 0;
		top: var(--header-height, 49px);
		display: flex;
		flex-direction: column;
		background: var(--color-surface);
		z-index: 50;
	}
	.spec-toolbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-3) var(--space-4);
		border-bottom: 1px solid var(--color-border);
		background: var(--color-surface);
		flex-shrink: 0;
	}
	.toolbar-left {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}
	.toolbar-right {
		display: flex;
		align-items: center;
		gap: var(--space-2);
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
	.project-name {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-text-tertiary);
	}
	.toolbar-btn {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-4);
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		border: 1px solid;
		border-radius: var(--radius-xs);
		cursor: pointer;
		transition: opacity var(--duration-fast) ease;
	}
	.toolbar-btn:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	.toolbar-btn.primary {
		color: oklch(0.97 0.005 250);
	}
	.toolbar-btn.primary:hover:not(:disabled) {
		opacity: 0.9;
	}
	.toolbar-btn.secondary {
		background: transparent;
		color: var(--color-text-secondary);
		border-color: var(--color-border);
	}
	.toolbar-btn.secondary:hover:not(:disabled) {
		border-color: var(--color-border-strong);
		color: var(--color-text);
	}

	.split-view {
		flex: 1;
		display: flex;
		overflow: hidden;
	}

	.chat-panel {
		width: 50%;
		display: flex;
		flex-direction: column;
		border-right: 1px solid var(--color-border);
	}
	.spec-panel {
		width: 50%;
		display: flex;
		flex-direction: column;
	}

	.panel-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-3) var(--space-4);
		border-bottom: 1px solid var(--color-border);
		flex-shrink: 0;
	}
	.panel-title {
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
	.panel-subtitle {
		font-family: var(--font-body);
		font-size: var(--text-xs);
		color: var(--color-text-tertiary);
	}
	.panel-status {
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		padding: 2px var(--space-2);
		border-radius: var(--radius-xs);
		background: oklch(0.68 0.14 160 / 0.1);
		color: var(--color-success);
	}
	.panel-status.empty {
		background: var(--color-surface-sunken);
		color: var(--color-text-tertiary);
	}

	.chat-messages {
		flex: 1;
		overflow-y: auto;
		padding: var(--space-4);
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}
	.chat-empty {
		text-align: center;
		padding: var(--space-12) var(--space-6);
		color: var(--color-text-tertiary);
	}
	.empty-icon {
		width: 64px;
		height: 64px;
		display: flex;
		align-items: center;
		justify-content: center;
		margin: 0 auto var(--space-4);
		background: var(--color-surface-sunken);
		border-radius: var(--radius-md);
		color: var(--color-text-tertiary);
	}
	.chat-empty h3 {
		font-family: var(--font-display);
		font-size: var(--text-md);
		font-weight: 600;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--color-text);
		margin-bottom: var(--space-2);
	}
	.chat-empty p {
		font-size: var(--text-sm);
		max-width: 400px;
		margin: 0 auto var(--space-6);
		line-height: var(--leading-relaxed);
	}
	.quick-start-actions {
		display: flex;
		gap: var(--space-2);
		justify-content: center;
		flex-wrap: wrap;
	}
	.quick-start-btn {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: var(--space-2) var(--space-4);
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
	.quick-start-btn:hover {
		border-color: var(--color-accent);
		color: var(--color-accent);
	}
	.quick-start-btn.primary {
		background: var(--color-accent-muted);
		border-color: var(--color-accent);
		color: var(--color-accent);
	}
	.quick-start-btn.primary:hover {
		background: var(--color-accent);
		color: var(--color-text-on-accent);
	}

	.option-buttons {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		padding: 0 var(--space-4) var(--space-2);
	}
	.option-btn {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-3);
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		cursor: pointer;
		transition: all var(--duration-fast) ease;
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--color-text);
		text-align: left;
	}
	.option-btn:hover {
		border-color: var(--color-accent);
		background: var(--color-accent-muted);
	}
	.option-letter {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		font-weight: 700;
		color: var(--color-accent);
		width: 18px;
		height: 18px;
		display: flex;
		align-items: center;
		justify-content: center;
		border-radius: var(--radius-xs);
		background: var(--color-accent-muted);
		flex-shrink: 0;
	}
	.option-btn:hover .option-letter {
		background: var(--color-accent);
		color: var(--color-text-on-accent);
	}
	.option-text {
		color: var(--color-text);
	}

	.chat-msg {
		padding: var(--space-3) var(--space-4);
		border-radius: var(--radius-xs);
		font-size: var(--text-sm);
		line-height: var(--leading-relaxed);
	}
	.chat-msg.user {
		background: var(--color-accent-muted);
		border: 1px solid oklch(0.86 0.03 250);
	}
	.chat-msg.assistant {
		background: var(--color-surface-raised);
		border: 1px solid var(--color-border);
	}
	.msg-role {
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--color-text-tertiary);
		display: block;
		margin-bottom: 4px;
	}
	.msg-content {
		color: var(--color-text);
		white-space: pre-wrap;
		word-break: break-word;
	}
	.typing {
		color: var(--color-text-tertiary);
		font-style: italic;
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}
	.dot-pulse {
		display: inline-block;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--color-accent);
		animation: pulse 1.4s ease-in-out infinite;
	}
	@keyframes pulse {
		0%, 100% { opacity: 0.3; transform: scale(0.8); }
		50% { opacity: 1; transform: scale(1); }
	}
	.stream-cursor {
		display: inline-block;
		width: 2px;
		height: 1em;
		background: var(--color-accent);
		margin-left: 1px;
		vertical-align: text-bottom;
		animation: blink 0.6s step-end infinite;
	}
	@keyframes blink {
		0%, 100% { opacity: 1; }
		50% { opacity: 0; }
	}

	.chat-input-area {
		border-top: 1px solid var(--color-border);
		padding: var(--space-3);
		flex-shrink: 0;
	}
	.input-hint {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--space-2) var(--space-3);
		margin-bottom: var(--space-2);
		background: oklch(0.68 0.14 160 / 0.06);
		border: 1px solid oklch(0.68 0.14 160 / 0.15);
		border-radius: var(--radius-xs);
		font-size: var(--text-xs);
		color: var(--color-success);
	}
	.inline-btn {
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		background: transparent;
		border: 1px solid oklch(0.68 0.14 160 / 0.3);
		border-radius: var(--radius-xs);
		padding: 2px var(--space-3);
		cursor: pointer;
		color: var(--color-success);
		transition: all var(--duration-fast) ease;
	}
	.inline-btn:hover {
		background: oklch(0.68 0.14 160 / 0.1);
	}
	.input-row {
		display: flex;
		gap: var(--space-2);
	}
	.input-row textarea {
		flex: 1;
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--color-text);
		background: var(--color-surface);
		resize: none;
		min-height: 44px;
		max-height: 120px;
	}
	.input-row textarea:focus {
		outline: none;
		border-color: var(--color-accent);
		box-shadow: 0 0 0 2px var(--color-accent-muted);
	}
	.send-btn {
		width: 44px;
		height: 44px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--color-accent);
		color: var(--color-text-on-accent);
		border: none;
		border-radius: var(--radius-xs);
		cursor: pointer;
		transition: background var(--duration-fast) ease;
		flex-shrink: 0;
	}
	.send-btn:hover { background: var(--color-accent-dark); }
	.send-btn:disabled { opacity: 0.4; cursor: not-allowed; }
	.input-actions {
		display: flex;
		gap: var(--space-2);
		margin-top: var(--space-2);
	}
	.action-chip {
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
	.action-chip:hover:not(:disabled) {
		border-color: var(--color-accent);
		color: var(--color-accent);
	}
	.action-chip:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	.spec-editor {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		padding: var(--space-4);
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
	.spec-field textarea {
		min-height: 200px;
		resize: vertical;
		flex: 1;
	}
	.spec-field input:focus, .spec-field textarea:focus {
		outline: none;
		border-color: var(--color-accent);
		box-shadow: 0 0 0 2px var(--color-accent-muted);
	}
</style>
