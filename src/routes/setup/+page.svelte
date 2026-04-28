<script lang="ts">
	import Button from '$lib/components/Button.svelte';
	import { Zap, CircleDot, Circle, CheckCircle, Copy } from 'lucide-svelte';

	let opencodeStatus: any = $state(null);
	let checking = $state(true);
	let copied = $state(false);

	$effect(() => {
		checkStatus();
	});

	async function checkStatus() {
		checking = true;
		try {
			const res = await fetch('/api/setup');
			opencodeStatus = await res.json();
		} catch {
			opencodeStatus = { available: false, error: 'Failed to check' };
		}
		checking = false;
	}

	function copyCommand(text: string) {
		navigator.clipboard.writeText(text);
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}
</script>

<div class="setup-page entrance">
	<div class="setup-container">
		<div class="setup-header">
			<div class="setup-icon">
				<Zap size={24} class="setup-brand-icon" />
			</div>
			<h1 class="setup-title">Setup OpenCode</h1>
			<p class="setup-subtitle">
				whatsnext.monster uses <strong>OpenCode</strong> as its AI engine. Install it once and all AI features
				&mdash; PRD parsing, complexity analysis, task expansion, and research &mdash; work automatically.
			</p>
		</div>

		<div class="status-bar" class:connected={opencodeStatus?.available} class:offline={!opencodeStatus?.available && !checking}>
			{#if checking}
				<CircleDot size={8} class="status-dot-icon checking" />
			{:else if opencodeStatus?.available}
				<CheckCircle size={8} class="status-dot-icon connected" />
			{:else}
				<Circle size={8} class="status-dot-icon offline" />
			{/if}
			<span class="status-text">
				{#if checking}
					Checking connection...
				{:else if opencodeStatus?.available}
					Connected &mdash; OpenCode v{opencodeStatus.version || '?'} ({opencodeStatus.model || 'auto'})
				{:else}
					Not connected
				{/if}
			</span>
			<Button variant="ghost" onclick={checkStatus}>Refresh</Button>
		</div>

		{#if !opencodeStatus?.available && !checking}
			<div class="steps">
				<section class="step">
					<div class="step-number">1</div>
					<div class="step-content">
						<h2 class="step-title">Install OpenCode</h2>
						<p class="step-desc">Choose one of the following methods:</p>

						<div class="install-methods">
							<div class="method">
								<div class="method-label">npm (recommended)</div>
								<code class="code-block" onclick={() => copyCommand('npm install -g opencode-ai')}>
									npm install -g opencode-ai
									<span class="copy-hint">{copied ? 'Copied' : 'Click to copy'}</span>
								</code>
							</div>
							<div class="method">
								<div class="method-label">Homebrew (macOS/Linux)</div>
								<code class="code-block" onclick={() => copyCommand('brew install anomalyco/tap/opencode')}>
									brew install anomalyco/tap/opencode
								</code>
							</div>
							<div class="method">
								<div class="method-label">Windows (Chocolatey)</div>
								<code class="code-block" onclick={() => copyCommand('choco install opencode')}>
									choco install opencode
								</code>
							</div>
							<div class="method">
								<div class="method-label">Windows (Scoop)</div>
								<code class="code-block" onclick={() => copyCommand('scoop install opencode')}>
									scoop install opencode
								</code>
							</div>
							<div class="method">
								<div class="method-label">curl (Linux/macOS)</div>
								<code class="code-block" onclick={() => copyCommand('curl -fsSL https://opencode.ai/install | bash')}>
									curl -fsSL https://opencode.ai/install | bash
								</code>
							</div>
						</div>
					</div>
				</section>

				<section class="step">
					<div class="step-number">2</div>
					<div class="step-content">
						<h2 class="step-title">Connect an AI Provider</h2>
						<p class="step-desc">
							OpenCode needs at least one LLM provider configured. Run this and follow the prompts:
						</p>
						<code class="code-block" onclick={() => copyCommand('opencode')}>
							opencode
							<span class="copy-hint">{copied ? 'Copied' : 'Click to copy'}</span>
						</code>
						<p class="step-desc">
							Then run <code class="inline">/connect</code> inside OpenCode and pick a provider.
							Supported providers include:
						</p>
						<ul class="provider-list">
							<li><strong>OpenCode Zen</strong> &mdash; Free models included, no extra account needed</li>
							<li><strong>Anthropic</strong> &mdash; Claude (Sonnet, Opus, Haiku)</li>
							<li><strong>OpenAI</strong> &mdash; GPT-4o, o1, o3</li>
							<li><strong>Google</strong> &mdash; Gemini 2.5 Pro</li>
							<li><strong>GitHub Copilot</strong> &mdash; Use your existing Copilot subscription</li>
							<li><strong>ChatGPT Plus/Pro</strong> &mdash; Use your existing OpenAI subscription</li>
							<li><strong>75+ providers</strong> via Models.dev &mdash; including local models (Ollama)</li>
						</ul>
					</div>
				</section>

				<section class="step">
					<div class="step-number">3</div>
					<div class="step-content">
						<h2 class="step-title">That's it</h2>
						<p class="step-desc">
							whatsnext.monster automatically starts the OpenCode server in the background when it launches.
							No manual startup needed. Once OpenCode is installed and has a provider configured,
							come back here and click <strong>Refresh</strong> to verify the connection.
						</p>
					</div>
				</section>
			</div>

			<div class="troubleshoot">
				<h3 class="troubleshoot-title">Troubleshooting</h3>
				<div class="troubleshoot-items">
					<details class="troubleshoot-item">
						<summary>OpenCode is installed but not detected</summary>
						<p>Make sure <code class="inline">opencode</code> is in your PATH. Verify by running:</p>
						<code class="code-block">opencode --version</code>
					</details>
					<details class="troubleshoot-item">
						<summary>Port 4096 is already in use</summary>
						<p>
							whatsnext.monster expects OpenCode on port <code class="inline">4096</code>. If something else
							uses that port, set the environment variable:
						</p>
						<code class="code-block">OPENCODE_SERVER_URL=http://localhost:YOUR_PORT</code>
					</details>
					<details class="troubleshoot-item">
						<summary>I want to use a different port</summary>
						<p>
							Set <code class="inline">OPENCODE_SERVER_URL</code> before starting whatsnext.monster, and
							start OpenCode manually on your preferred port:
						</p>
						<code class="code-block">opencode serve --port 8080</code>
					</details>
					<details class="troubleshoot-item">
						<summary>Using Ollama / local models</summary>
						<p>
							OpenCode supports Ollama. Start Ollama, then in OpenCode run
							<code class="inline">/connect</code> and select Ollama. No API key needed.
						</p>
					</details>
				</div>
			</div>
		{:else if opencodeStatus?.available}
			<div class="success-section">
				<CheckCircle size={32} class="success-icon-lucide" />
				<h2 class="success-title">OpenCode is connected</h2>
				<p class="success-desc">
					All AI features are active. Head to the
					<a href="/settings/ai-providers">Settings</a> page to configure
					providers per role, or just start using the app.
				</p>
				<div class="success-actions">
					<a href="/"><Button variant="primary">Go to Projects</Button></a>
					<a href="/settings/ai-providers"><Button variant="secondary">Provider Settings</Button></a>
				</div>
			</div>
		{/if}

		<div class="setup-footer">
			<p>
				More info at <a href="https://opencode.ai" target="_blank" rel="noopener">opencode.ai</a>
				&bull;
				<a href="https://github.com/anomalyco/opencode" target="_blank" rel="noopener">GitHub</a>
				&bull;
				<a href="https://opencode.ai/docs" target="_blank" rel="noopener">Docs</a>
			</p>
		</div>
	</div>
</div>

<style>
	.setup-page {
		max-width: 720px;
		margin: 0 auto;
	}
	.setup-container { display: flex; flex-direction: column; gap: var(--space-8); }

	.setup-header { text-align: center; padding: var(--space-8) 0; }
	.setup-icon { margin-bottom: var(--space-4); display: flex; justify-content: center; }
	:global(.setup-brand-icon) { color: var(--color-accent); }
	.setup-title {
		font-family: var(--font-display);
		font-size: var(--text-2xl);
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--color-text);
		margin-bottom: var(--space-3);
	}
	.setup-subtitle {
		font-size: var(--text-base);
		color: var(--color-text-secondary);
		line-height: var(--leading-relaxed);
		max-width: 52ch;
		margin: 0 auto;
	}

	.status-bar {
		display: flex; align-items: center; gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--color-border);
		background: var(--color-surface);
	}
	.status-bar.connected { border-color: var(--color-success); }
	.status-bar.offline { border-color: var(--color-warning); }
	:global(.status-dot-icon) { flex-shrink: 0; }
	:global(.status-dot-icon.checking) { color: var(--color-text-tertiary); }
	:global(.status-dot-icon.connected) { color: var(--color-success); }
	:global(.status-dot-icon.offline) { color: var(--color-warning); }
	.status-text {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-text-secondary);
		flex: 1;
	}

	.steps { display: flex; flex-direction: column; gap: var(--space-6); }
	.step {
		display: flex; gap: var(--space-4);
		padding: var(--space-6);
		border: 1px solid var(--color-border);
		background: var(--color-surface);
	}
	.step-number {
		font-family: var(--font-display);
		font-size: var(--text-xl);
		font-weight: 700;
		color: var(--color-accent);
		flex-shrink: 0;
		width: 32px; height: 32px;
		display: flex; align-items: center; justify-content: center;
		border: 2px solid var(--color-accent);
		border-radius: var(--radius-sm);
	}
	.step-content { flex: 1; display: flex; flex-direction: column; gap: var(--space-3); }
	.step-title {
		font-family: var(--font-display);
		font-size: var(--text-md);
		font-weight: 600;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--color-text);
	}
	.step-desc {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
		line-height: var(--leading-relaxed);
	}

	.install-methods { display: flex; flex-direction: column; gap: var(--space-2); }
	.method { display: flex; flex-direction: column; gap: 2px; }
	.method-label {
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--color-text-tertiary);
	}
	.code-block {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		background: var(--color-surface-sunken);
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-xs);
		position: relative;
		display: block;
		cursor: pointer;
		border: 1px solid transparent;
		transition: border-color var(--duration-fast) ease;
	}
	.code-block:hover { border-color: var(--color-border-strong); }
	.copy-hint {
		position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
		font-size: 9px; color: var(--color-text-tertiary);
		font-family: var(--font-body);
	}
	.inline {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		background: var(--color-surface-sunken);
		padding: 1px 4px;
		border-radius: 2px;
	}

	.provider-list {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
		line-height: var(--leading-relaxed);
		padding-left: var(--space-4);
		display: flex; flex-direction: column; gap: 2px;
	}
	.provider-list li::marker { color: var(--color-accent); }

	.troubleshoot {
		border: 1px solid var(--color-border);
		padding: var(--space-6);
		background: var(--color-surface);
	}
	.troubleshoot-title {
		font-family: var(--font-display);
		font-size: var(--text-sm);
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--color-text);
		margin-bottom: var(--space-4);
	}
	.troubleshoot-items { display: flex; flex-direction: column; gap: var(--space-2); }
	.troubleshoot-item {
		font-size: var(--text-sm);
		border: 1px solid var(--color-border);
	}
	.troubleshoot-item summary {
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 500;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		padding: var(--space-2) var(--space-3);
		cursor: pointer;
		color: var(--color-text-secondary);
		transition: color var(--duration-fast) ease;
	}
	.troubleshoot-item summary:hover { color: var(--color-text); }
	.troubleshoot-item[open] summary { color: var(--color-text); border-bottom: 1px solid var(--color-border); }
	.troubleshoot-item p {
		padding: var(--space-3);
		color: var(--color-text-secondary);
		line-height: var(--leading-relaxed);
		margin: 0;
	}
	.troubleshoot-item .code-block { margin: var(--space-2) var(--space-3) var(--space-3); }

	.success-section {
		text-align: center;
		padding: var(--space-12) var(--space-6);
		border: 1px solid var(--color-success);
		background: var(--color-surface);
	}
	:global(.success-icon-lucide) { color: var(--color-success); margin-bottom: var(--space-3); }
	.success-title {
		font-family: var(--font-display);
		font-size: var(--text-lg);
		font-weight: 600;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--color-text);
		margin-bottom: var(--space-3);
	}
	.success-desc {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
		max-width: 44ch;
		margin: 0 auto var(--space-6);
		line-height: var(--leading-relaxed);
	}
	.success-desc a { color: var(--color-accent); }
	.success-desc a:hover { text-decoration: underline; }
	.success-actions { display: flex; gap: var(--space-3); justify-content: center; }

	.setup-footer {
		text-align: center;
		padding: var(--space-6) 0;
		border-top: 1px solid var(--color-border);
	}
	.setup-footer p { font-size: var(--text-xs); color: var(--color-text-tertiary); }
	.setup-footer a { color: var(--color-accent); }
	.setup-footer a:hover { text-decoration: underline; }
</style>
