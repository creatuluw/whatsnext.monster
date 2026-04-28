<script lang="ts">
	import { Send, Sparkles, BarChart3, MessageSquare } from 'lucide-svelte';

	interface Props {
		projectId: number;
		context?: string;
	}

	let { projectId, context = '' }: Props = $props();

	let messages: { role: 'user' | 'assistant'; content: string }[] = $state([]);
	let input = $state('');
	let loading = $state(false);
	let mode = $state<'assist' | 'rewrite' | 'analyze'>('assist');

	async function send() {
		if (!input.trim() || loading) return;
		const msg = input.trim();
		input = '';
		messages = [...messages, { role: 'user', content: msg }];
		loading = true;
		try {
			const res = await fetch(`/api/projects/${projectId}/llm-chat`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ message: msg, context, mode })
			});
			const data = await res.json();
			messages = [...messages, { role: 'assistant', content: data.response }];
		} catch {
			messages = [...messages, { role: 'assistant', content: 'Error: Could not get response.' }];
		}
		loading = false;
	}

	async function quickAction(action: 'rewrite' | 'analyze') {
		if (!context.trim()) return;
		mode = action;
		const msg = action === 'rewrite' ? 'Rewrite this to be clearer and more detailed' : 'Analyze this and provide feedback';
		messages = [...messages, { role: 'user', content: msg }];
		loading = true;
		try {
			const res = await fetch(`/api/projects/${projectId}/llm-chat`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ message: msg, context, mode: action })
			});
			const data = await res.json();
			messages = [...messages, { role: 'assistant', content: data.response }];
		} catch {
			messages = [...messages, { role: 'assistant', content: 'Error: Could not get response.' }];
		}
		loading = false;
		mode = 'assist';
	}
</script>

<div class="llm-sidebar">
	<div class="llm-header">
		<span class="llm-title"><Sparkles size={14} /> AI Assistant</span>
		<div class="llm-modes">
			<button class="mode-btn" class:active={mode === 'assist'} onclick={() => mode = 'assist'} title="Chat">
				<MessageSquare size={12} />
			</button>
			<button class="mode-btn" class:active={mode === 'rewrite'} onclick={() => quickAction('rewrite')} title="Rewrite">
				<Sparkles size={12} />
			</button>
			<button class="mode-btn" class:active={mode === 'analyze'} onclick={() => quickAction('analyze')} title="Analyze">
				<BarChart3 size={12} />
			</button>
		</div>
	</div>
	<div class="llm-messages">
		{#if messages.length === 0}
			<div class="llm-empty">
				<p>Ask for rewrites, analysis, or feedback on your spec.</p>
				<div class="llm-quick-actions">
					<button class="quick-btn" onclick={() => quickAction('rewrite')}>
						<Sparkles size={11} /> Rewrite
					</button>
					<button class="quick-btn" onclick={() => quickAction('analyze')}>
						<BarChart3 size={11} /> Analyze
					</button>
				</div>
			</div>
		{/if}
		{#each messages as msg}
			<div class="llm-msg {msg.role}">
				<span class="msg-role">{msg.role === 'user' ? 'You' : 'AI'}</span>
				<p>{msg.content}</p>
			</div>
		{/each}
		{#if loading}
			<div class="llm-msg assistant">
				<span class="msg-role">AI</span>
				<p class="typing">Thinking...</p>
			</div>
		{/if}
	</div>
	<div class="llm-input">
		<input
			type="text"
			placeholder="Ask the AI..."
			bind:value={input}
			onkeydown={(e) => { if (e.key === 'Enter') send(); }}
			disabled={loading}
		/>
		<button class="send-btn" onclick={send} disabled={loading || !input.trim()}>
			<Send size={14} />
		</button>
	</div>
</div>

<style>
	.llm-sidebar {
		display: flex;
		flex-direction: column;
		height: 100%;
		border-left: 1px solid var(--color-border);
		background: var(--color-surface);
	}
	.llm-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: var(--space-3) var(--space-4);
		border-bottom: 1px solid var(--color-border);
	}
	.llm-title {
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
	.llm-modes { display: flex; gap: 2px; }
	.mode-btn {
		width: 28px; height: 28px;
		display: flex; align-items: center; justify-content: center;
		background: transparent;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		cursor: pointer;
		color: var(--color-text-tertiary);
		transition: all var(--duration-fast) ease;
	}
	.mode-btn:hover, .mode-btn.active {
		color: var(--color-accent);
		border-color: var(--color-accent);
		background: var(--color-accent-muted);
	}
	.llm-messages {
		flex: 1;
		overflow-y: auto;
		padding: var(--space-3);
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}
	.llm-empty {
		text-align: center;
		padding: var(--space-8) var(--space-4);
		color: var(--color-text-tertiary);
		font-size: var(--text-sm);
	}
	.llm-quick-actions {
		display: flex;
		gap: var(--space-2);
		justify-content: center;
		margin-top: var(--space-4);
	}
	.quick-btn {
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
	.quick-btn:hover {
		border-color: var(--color-accent);
		color: var(--color-accent);
	}
	.llm-msg {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-xs);
		font-size: var(--text-sm);
		line-height: var(--leading-relaxed);
	}
	.llm-msg.user {
		background: var(--color-accent-muted);
		border: 1px solid oklch(0.86 0.03 250);
	}
	.llm-msg.assistant {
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
		margin-bottom: 2px;
	}
	.llm-msg p { color: var(--color-text); white-space: pre-wrap; word-break: break-word; }
	.typing { color: var(--color-text-tertiary); font-style: italic; }
	.llm-input {
		display: flex;
		gap: var(--space-2);
		padding: var(--space-3);
		border-top: 1px solid var(--color-border);
	}
	.llm-input input {
		flex: 1;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--color-text);
		background: var(--color-surface);
	}
	.llm-input input:focus { outline: none; border-color: var(--color-accent); }
	.send-btn {
		width: 36px; height: 36px;
		display: flex; align-items: center; justify-content: center;
		background: var(--color-accent);
		color: var(--color-text-on-accent);
		border: none;
		border-radius: var(--radius-xs);
		cursor: pointer;
		transition: background var(--duration-fast) ease;
	}
	.send-btn:hover { background: var(--color-accent-dark); }
	.send-btn:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
