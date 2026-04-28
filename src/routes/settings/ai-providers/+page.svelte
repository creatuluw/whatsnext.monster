<script lang="ts">
	import Button from '$lib/components/Button.svelte';
	import Input from '$lib/components/Input.svelte';
	import Card from '$lib/components/Card.svelte';
	import Tag from '$lib/components/Tag.svelte';
	import { Zap, CircleDot, Circle, CheckCircle, Copy } from 'lucide-svelte';

	let configs: any[] = $state([]);
	let available: string[] = $state([]);
	let opencode: any = $state(null);
	let loading = $state(true);
	let editingRole: string | null = $state(null);
	let editProvider = $state('');
	let editApiKey = $state('');
	let editModel = $state('');
	let testing = $state(false);
	let testResult: string | null = $state(null);
	let copied = $state(false);

	$effect(() => { loadConfigs(); });

	async function loadConfigs() {
		loading = true;
		const res = await fetch('/api/settings/ai-providers');
		const data = await res.json();
		configs = data.providers || [];
		available = data.available || [];
		opencode = data.opencode || null;
		loading = false;
	}

	async function checkStatus() {
		const res = await fetch('/api/setup');
		opencode = await res.json();
		await loadConfigs();
	}

	function copyCommand(text: string) {
		navigator.clipboard.writeText(text);
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}

	function startEdit(role: string) {
		const existing = configs.find((c: any) => c.role === role);
		editingRole = role;
		editProvider = existing?.provider || 'opencode';
		editApiKey = '';
		editModel = existing?.model || '';
		testResult = null;
	}

	async function saveConfig() {
		if (!editingRole) return;
		if (editProvider !== 'opencode' && !editApiKey) return;

		const res = await fetch('/api/settings/ai-providers', {
			method: 'PUT',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				provider: editProvider,
				apiKey: editProvider === 'opencode' ? '' : editApiKey,
				model: editModel || (editProvider === 'opencode' ? 'auto' : ''),
				role: editingRole
			})
		});
		if (res.ok) {
			editingRole = null;
			await loadConfigs();
		} else {
			const data = await res.json();
			testResult = data.message || 'Save failed';
		}
	}

	async function useOpenCode(role: string) {
		const res = await fetch('/api/settings/ai-providers', {
			method: 'PUT',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ provider: 'opencode', model: 'auto', role })
		});
		if (res.ok) {
			await loadConfigs();
		} else {
			const data = await res.json();
			alert(data.message || 'Failed to connect to OpenCode');
		}
	}

	async function testConnection() {
		testing = true;
		testResult = null;
		testResult = 'Validation happens on save.';
		testing = false;
	}
</script>

<div class="page-header entrance">
	<div class="page-header-left">
		<h1 class="page-title">AI Providers</h1>
	</div>
</div>

{#if loading}
	<div class="loading">Loading...</div>
{:else}
	{#if !opencode?.available}
		<div class="setup-section entrance entrance-d1">
			<div class="setup-header-inline">
				<Zap size={20} class="setup-brand-icon" />
				<h2 class="setup-inline-title">Setup OpenCode</h2>
			</div>
			<p class="setup-inline-subtitle">
				whatsnext.monster uses <strong>OpenCode</strong> as its AI engine. Install it once and all AI features work automatically.
			</p>
			<div class="status-bar setup-status" class:connected={opencode?.available} class:offline={!opencode?.available}>
				{#if loading}
					<CircleDot size={8} class="status-dot-icon checking" />
				{:else if opencode?.available}
					<CheckCircle size={8} class="status-dot-icon connected" />
				{:else}
					<Circle size={8} class="status-dot-icon offline" />
				{/if}
				<span class="status-text-inline">Not connected</span>
				<Button variant="ghost" onclick={checkStatus}>Refresh</Button>
			</div>
			<div class="steps">
				<section class="step">
					<div class="step-number">1</div>
					<div class="step-content">
						<h3 class="step-title">Install OpenCode</h3>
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
						<h3 class="step-title">Connect an AI Provider</h3>
						<p class="step-desc">OpenCode needs at least one LLM provider configured. Run this and follow the prompts:</p>
						<code class="code-block" onclick={() => copyCommand('opencode')}>
							opencode
							<span class="copy-hint">{copied ? 'Copied' : 'Click to copy'}</span>
						</code>
						<p class="step-desc">Then run <code class="inline">/connect</code> inside OpenCode and pick a provider.</p>
					</div>
				</section>
				<section class="step">
					<div class="step-number">3</div>
					<div class="step-content">
						<h3 class="step-title">That's it</h3>
						<p class="step-desc">
							whatsnext.monster automatically starts the OpenCode server in the background when it launches.
							Once OpenCode is installed and has a provider configured, click <strong>Refresh</strong> above to verify.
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
						<p>Set the environment variable:</p>
						<code class="code-block">OPENCODE_SERVER_URL=http://localhost:YOUR_PORT</code>
					</details>
					<details class="troubleshoot-item">
						<summary>Using Ollama / local models</summary>
						<p>OpenCode supports Ollama. Start Ollama, then in OpenCode run <code class="inline">/connect</code> and select Ollama.</p>
					</details>
				</div>
			</div>
		</div>
	{/if}

	<div class="opencode-banner entrance entrance-d1">
		<div class="banner-left">
			<div class="banner-title">OpenCode</div>
			<div class="banner-desc">
				{#if opencode?.available}
					Connected to OpenCode v{opencode.version || '?'} &mdash; using model: <strong>{opencode.model || 'auto'}</strong>. All AI features work automatically.
				{:else}
					Not connected. Start OpenCode with <code class="inline-code">opencode serve</code> to enable AI features without API keys.
				{/if}
			</div>
		</div>
		<div class="banner-right">
			{#if opencode?.available}
				<Tag variant="success">Connected</Tag>
			{:else}
				<Tag variant="warning">Offline</Tag>
			{/if}
		</div>
	</div>

	<div class="provider-sections">
		{#each ['main', 'research', 'fallback'] as role}
			{@const config = configs.find((c: any) => c.role === role)}
			<div class="provider-section entrance entrance-d{role === 'main' ? '2' : role === 'research' ? '3' : '4'}">
				<div class="section-header">
					<h2 class="section-title">{role} Model</h2>
					{#if config?.provider === 'opencode'}
						<Tag variant="accent">OpenCode</Tag>
					{:else if config}
						<Tag variant="success">Connected</Tag>
					{:else}
						<Tag variant="default">Not Set</Tag>
					{/if}
				</div>

				{#if editingRole === role}
					<div class="edit-form">
						<div class="field">
							<label class="field-label">Provider</label>
							<select bind:value={editProvider}>
								{#each available as p}
									<option value={p}>{p}</option>
								{/each}
							</select>
						</div>
						{#if editProvider !== 'opencode'}
							<Input label="API Key" placeholder="Enter API key" bind:value={editApiKey} id="key-{role}" />
							<Input label="Model" placeholder="e.g. gpt-4o" bind:value={editModel} id="model-{role}" />
						{:else}
							<Input label="Model" placeholder="auto (detected from OpenCode)" bind:value={editModel} id="model-{role}" />
							<div class="opencode-hint">Uses the model configured in OpenCode. Leave empty for auto-detection.</div>
						{/if}
						{#if testResult}
							<div class="test-result">{testResult}</div>
						{/if}
						<div class="form-actions">
							<Button onclick={saveConfig}>Save</Button>
							<Button variant="ghost" onclick={() => editingRole = null}>Cancel</Button>
						</div>
					</div>
				{:else}
					<div class="provider-info">
						{#if config}
							<div class="info-row"><span class="info-label">Provider:</span><span>{config.provider}</span></div>
							<div class="info-row"><span class="info-label">Model:</span><span>{config.model || 'default'}</span></div>
							{#if config.provider !== 'opencode'}
								<div class="info-row"><span class="info-label">Key:</span><span class="mono">{config.apiKey}</span></div>
							{/if}
						{:else if opencode?.available}
							<p class="no-config">Using OpenCode automatically as fallback. Click "Use OpenCode" to set it explicitly.</p>
							<Button variant="secondary" onclick={() => useOpenCode(role)}>Use OpenCode</Button>
						{:else}
							<p class="no-config">No {role} provider configured</p>
						{/if}
						{#if !config || config.provider !== 'opencode'}
							<Button variant="secondary" onclick={() => startEdit(role)}>
								{config ? 'Edit' : 'Configure'}
							</Button>
						{:else}
							<Button variant="secondary" onclick={() => startEdit(role)}>Edit</Button>
							<Button variant="ghost" onclick={() => startEdit(role)}>Switch Provider</Button>
						{/if}
					</div>
				{/if}
			</div>
		{/each}
	</div>
{/if}

<style>
	.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-8); }
	.page-header-left { display: flex; align-items: baseline; gap: var(--space-4); }
	.page-title { font-family: var(--font-display); font-size: var(--text-xl); font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }

	.opencode-banner {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: var(--space-4) var(--space-6);
		border: 1px solid var(--color-border);
		background: var(--color-surface);
		margin-bottom: var(--space-6);
	}
	.banner-left { display: flex; flex-direction: column; gap: var(--space-1); }
	.banner-title { font-family: var(--font-display); font-size: var(--text-md); font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
	.banner-desc { font-size: var(--text-sm); color: var(--color-text-secondary); }
	.inline-code { font-family: var(--font-mono); font-size: var(--text-xs); background: var(--color-surface-sunken); padding: 2px 6px; border-radius: var(--radius-xs); }
	.banner-right { flex-shrink: 0; }

	.provider-sections { display: flex; flex-direction: column; gap: var(--space-6); max-width: 600px; }
	.provider-section { border: 1px solid var(--color-border); padding: var(--space-6); }
	.section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-4); }
	.section-title { font-family: var(--font-display); font-size: var(--text-md); font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
	.provider-info { display: flex; flex-direction: column; gap: var(--space-3); }
	.info-row { display: flex; gap: var(--space-2); font-size: var(--text-sm); }
	.info-label { font-family: var(--font-display); font-size: var(--text-xs); font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-text-secondary); min-width: 80px; }
	.mono { font-family: var(--font-mono); font-size: var(--text-xs); color: var(--color-text-tertiary); }
	.no-config { font-size: var(--text-sm); color: var(--color-text-tertiary); font-style: italic; }
	.edit-form { display: flex; flex-direction: column; gap: var(--space-4); }
	.field { display: flex; flex-direction: column; gap: var(--space-2); }
	.field-label { font-family: var(--font-display); font-size: var(--text-xs); font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text); }
	select {
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border-strong);
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		color: var(--color-text);
		background: var(--color-surface);
		border-radius: var(--radius-xs);
		transition: border-color var(--duration-fast) ease, box-shadow var(--duration-fast) ease;
		appearance: none;
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23555' d='M2 4l4 4 4-4'/%3E%3C/svg%3E");
		background-repeat: no-repeat;
		background-position: right 8px center;
		padding-right: 28px;
		cursor: pointer;
	}
	select:focus {
		outline: none;
		border-color: var(--color-accent);
		box-shadow: 0 0 0 2px var(--color-accent-muted);
	}
	.opencode-hint { font-size: var(--text-xs); color: var(--color-text-tertiary); font-style: italic; }
	.form-actions { display: flex; gap: var(--space-2); }
	.test-result { padding: var(--space-2); font-size: var(--text-sm); color: var(--color-accent); }
	.loading { text-align: center; padding: var(--space-16); font-family: var(--font-mono); color: var(--color-text-tertiary); }

	.setup-section { margin-bottom: var(--space-8); border: 1px solid var(--color-border); padding: var(--space-6); background: var(--color-surface); }
	.setup-header-inline { display: flex; align-items: center; gap: var(--space-2); margin-bottom: var(--space-2); }
	:global(.setup-brand-icon) { color: var(--color-accent); }
	.setup-inline-title { font-family: var(--font-display); font-size: var(--text-md); font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
	.setup-inline-subtitle { font-size: var(--text-sm); color: var(--color-text-secondary); margin-bottom: var(--space-4); line-height: var(--leading-relaxed); }
	.setup-status { margin-bottom: var(--space-6); }
	.status-text-inline { font-family: var(--font-mono); font-size: var(--text-xs); color: var(--color-text-secondary); flex: 1; }
	:global(.status-dot-icon) { flex-shrink: 0; }
	:global(.status-dot-icon.checking) { color: var(--color-text-tertiary); }
	:global(.status-dot-icon.connected) { color: var(--color-success); }
	:global(.status-dot-icon.offline) { color: var(--color-warning); }
	.steps { display: flex; flex-direction: column; gap: var(--space-4); margin-bottom: var(--space-6); }
	.step { display: flex; gap: var(--space-4); padding: var(--space-4); border: 1px solid var(--color-border); background: var(--color-surface-sunken); }
	.step-number { font-family: var(--font-display); font-size: var(--text-lg); font-weight: 700; color: var(--color-accent); flex-shrink: 0; width: 28px; height: 28px; display: flex; align-items: center; justify-content: center; border: 2px solid var(--color-accent); border-radius: var(--radius-sm); }
	.step-content { flex: 1; display: flex; flex-direction: column; gap: var(--space-2); }
	.step-title { font-family: var(--font-display); font-size: var(--text-sm); font-weight: 600; letter-spacing: 0.02em; text-transform: uppercase; }
	.step-desc { font-size: var(--text-sm); color: var(--color-text-secondary); line-height: var(--leading-relaxed); }
	.install-methods { display: flex; flex-direction: column; gap: var(--space-2); }
	.method { display: flex; flex-direction: column; gap: 2px; }
	.method-label { font-family: var(--font-display); font-size: 9px; font-weight: 600; letter-spacing: 0.1em; text-transform: uppercase; color: var(--color-text-tertiary); }
	.code-block { font-family: var(--font-mono); font-size: var(--text-sm); background: var(--color-surface); padding: var(--space-2) var(--space-3); border-radius: var(--radius-xs); position: relative; display: block; cursor: pointer; border: 1px solid transparent; transition: border-color var(--duration-fast) ease; }
	.code-block:hover { border-color: var(--color-border-strong); }
	.copy-hint { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); font-size: 9px; color: var(--color-text-tertiary); font-family: var(--font-body); }
	.inline { font-family: var(--font-mono); font-size: var(--text-xs); background: var(--color-surface-sunken); padding: 1px 4px; border-radius: 2px; }
	.troubleshoot { border: 1px solid var(--color-border); padding: var(--space-4); background: var(--color-surface-sunken); }
	.troubleshoot-items { display: flex; flex-direction: column; gap: var(--space-2); }
	.troubleshoot-item { font-size: var(--text-sm); border: 1px solid var(--color-border); }
	.troubleshoot-item summary { font-family: var(--font-display); font-size: var(--text-xs); font-weight: 500; letter-spacing: 0.04em; text-transform: uppercase; padding: var(--space-2) var(--space-3); cursor: pointer; color: var(--color-text-secondary); }
	.troubleshoot-item summary:hover { color: var(--color-text); }
	.troubleshoot-item[open] summary { color: var(--color-text); border-bottom: 1px solid var(--color-border); }
	.troubleshoot-item p { padding: var(--space-3); color: var(--color-text-secondary); line-height: var(--leading-relaxed); margin: 0; }
	.troubleshoot-item .code-block { margin: var(--space-2) var(--space-3) var(--space-3); }
	.troubleshoot-title { font-family: var(--font-display); font-size: var(--text-sm); font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--color-text); margin-bottom: var(--space-3); }
</style>
