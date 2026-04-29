<script lang="ts">
	import Card from '$lib/components/Card.svelte';
	import Button from '$lib/components/Button.svelte';
	import ProgressBar from '$lib/components/ProgressBar.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import Input from '$lib/components/Input.svelte';
	import { FolderOpen, Folder, Check, X, Square } from 'lucide-svelte';

	let projects: any[] = $state([]);
	let showModal = $state(false);
	let newName = $state('');
	let newDesc = $state('');
	let loading = $state(true);
	let folderHandle: FileSystemDirectoryHandle | null = $state(null);
	let folderName = $state('');
	let folderError = $state('');
	let creating = $state(false);
	let folderPath = $state('');
	let folderPathValid: boolean | null = $state(null);
	let folderPathHint = $state('');

	$effect(() => {
		loadProjects();
	});

	async function loadProjects() {
		loading = true;
		const res = await fetch('/api/projects');
		projects = await res.json();
		loading = false;
	}

	async function pickFolder() {
		folderError = '';
		try {
			const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
			folderHandle = handle;
			folderName = handle.name;
			if (!newName.trim()) {
				newName = handle.name;
			}
			if (!folderPath.trim()) {
				folderPath = handle.name;
			}
		} catch (e: any) {
			if (e.name !== 'AbortError') {
				folderError = 'Could not access folder. Please try again.';
			}
		}
	}

	async function validateFolderPath() {
		if (!folderPath.trim()) {
			folderPathValid = null;
			folderPathHint = '';
			return;
		}
		try {
			const res = await fetch('/api/validate-path', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ path: folderPath.trim() })
			});
			const data = await res.json();
			folderPathValid = data.valid;
			folderPathHint = data.valid ? '' : data.reason;
		} catch {
			folderPathValid = false;
			folderPathHint = 'Could not validate path';
		}
	}

	function resetModal() {
		newName = '';
		newDesc = '';
		folderHandle = null;
		folderName = '';
		folderError = '';
		folderPath = '';
		folderPathValid = null;
		folderPathHint = '';
		creating = false;
		showModal = false;
	}

	async function createProject() {
		if (!folderName.trim()) return;
		if (!newName.trim()) return;
		if (!folderPath.trim()) return;
		creating = true;
		folderError = '';
		try {
			await validateFolderPath();
			if (folderPathValid === false) {
				folderError = 'The folder path does not exist on disk. Please enter a valid absolute path.';
				creating = false;
				return;
			}
			if (folderHandle) {
				await folderHandle.getDirectoryHandle('.whatsnext.monster', { create: true });
			}
			await fetch('/api/projects', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name: newName, description: newDesc, folderPath: folderPath.trim() })
			});
			resetModal();
			await loadProjects();
		} catch (e: any) {
			folderError = 'Failed to initialize project folder. Check write permissions.';
		} finally {
			creating = false;
		}
	}

	async function deleteProject(id: number) {
		if (!confirm('Delete this project and all its tasks?')) return;
		await fetch(`/api/projects/${id}`, { method: 'DELETE' });
		await loadProjects();
	}
</script>

<div class="page-header entrance">
	<div class="page-header-left">
		<h1 class="page-title">Projects</h1>
		<span class="page-count">{projects.length} projects</span>
	</div>
	<Button onclick={() => showModal = true}>+ New Project</Button>
</div>

{#if loading}
	<div class="loading">Loading...</div>
{:else if projects.length === 0}
	<div class="empty-state entrance entrance-d1">
		<Square size={48} class="empty-icon-lucide" />
		<h2 class="empty-title">No Projects Yet</h2>
		<p class="empty-desc">Create your first project to start managing tasks with AI-powered parsing and analysis.</p>
		<Button onclick={() => showModal = true}>Create First Project</Button>
	</div>
{:else}
	<div class="project-grid">
		{#each projects as project, i}
			<a href="/projects/{project.id}" class="project-card entrance entrance-d{i % 6 > 4 ? 4 : i % 6}">
				<div class="card-id">PRJ-{project.id}{#if project.folderPath} · {project.folderPath}{/if}</div>
				<h3 class="card-title">{project.name}</h3>
				{#if project.description}
					<p class="card-body">{project.description}</p>
				{/if}
				<div class="card-footer">
					<ProgressBar percent={project.progress} />
				</div>
				<div class="card-meta">
					<span class="meta-item">{project.taskCount} tasks</span>
					<button class="delete-btn" onclick={(e: MouseEvent) => { e.stopPropagation(); e.preventDefault(); deleteProject(project.id); }}><X size={16} /></button>
				</div>
			</a>
		{/each}
	</div>
{/if}

<Modal bind:open={showModal} title="New Project" ref="PRJ-NEW" onclose={resetModal} footer={(() => { return undefined; })()}>
	<div style="display:flex;flex-direction:column;gap:var(--space-4);">
		{#if !folderName}
			<div class="folder-pick-zone">
				<FolderOpen size={32} class="folder-pick-icon-lucide" />
				<p class="folder-pick-label">Connect a folder on your machine</p>
				<p class="folder-pick-hint">A .whatsnext.monster folder will be created inside to store project data</p>
				<Button variant="primary" onclick={pickFolder}>Choose Folder</Button>
				{#if folderError}
					<span class="folder-error">{folderError}</span>
				{/if}
			</div>
		{:else}
			<div class="folder-connected">
				<div class="folder-info">
					<Check size={14} class="folder-check-icon" />
					<span class="folder-label">Connected folder</span>
				</div>
				<div class="folder-connected-name">
					<Folder size={14} class="folder-icon-sm-lucide" />
					<span>{folderName}</span>
				</div>
				<button class="folder-change-btn" onclick={() => { folderHandle = null; folderName = ''; newName = ''; }}>Change</button>
			</div>
			<Input label="Project Name" placeholder="My Project" bind:value={newName} id="project-name" hint="Pre-filled from folder name — edit to customize" />
			<Input label="Description" placeholder="Optional description" bind:value={newDesc} id="project-desc" />
			<Input
				label="Absolute Folder Path"
				placeholder="e.g. C:\Users\me\projects\my-app or /home/me/projects/my-app"
				bind:value={folderPath}
				id="folder-path"
				hint={folderPathValid === false ? folderPathHint : folderPathValid === true ? 'Path verified' : 'The full path to this folder on disk, used for codebase analysis and file sync'}
				onchange={validateFolderPath}
				oninput={() => { folderPathValid = null; folderPathHint = ''; }}
			/>
			{#if folderError}
				<span class="folder-error">{folderError}</span>
			{/if}
			<Button variant="primary" onclick={createProject} disabled={creating}>{creating ? 'Initializing...' : 'Create'}</Button>
		{/if}
	</div>
</Modal>

<style>
	.page-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: var(--space-8);
	}
	.page-header-left { display: flex; align-items: baseline; gap: var(--space-4); }
	.page-title {
		font-family: var(--font-display);
		font-size: var(--text-xl);
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--color-text);
	}
	.page-count {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-text-tertiary);
	}
	.project-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
		gap: var(--space-4);
	}
	.project-card {
		background: var(--color-surface);
		padding: var(--space-6);
		text-decoration: none;
		color: inherit;
		transition: background var(--duration-fast) ease;
		position: relative;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-md);
	}
	.project-card:hover { background: var(--color-surface-raised); }
	.card-id {
		font-family: var(--font-mono);
		font-size: 9px;
		letter-spacing: 0.1em;
		color: var(--color-text-tertiary);
		margin-bottom: var(--space-3);
	}
	.card-title {
		font-family: var(--font-display);
		font-size: var(--text-md);
		font-weight: 600;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--color-text);
		margin-bottom: var(--space-2);
	}
	.card-body {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
		margin-bottom: var(--space-4);
	}

	.card-footer { margin-top: auto; }
	.card-meta {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-top: var(--space-3);
	}
	.meta-item {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-text-tertiary);
	}
	.delete-btn {
		background: none;
		border: none;
		color: var(--color-text-tertiary);
		cursor: pointer;
		font-size: 16px;
		padding: 4px;
		transition: color var(--duration-fast) ease;
	}
	.delete-btn:hover { color: var(--color-danger); }
	.empty-state {
		text-align: center;
		padding: var(--space-24) var(--space-8);
	}
	:global(.empty-icon-lucide) { color: var(--color-text-tertiary); margin-bottom: var(--space-4); }
	.empty-title {
		font-family: var(--font-display);
		font-size: var(--text-lg);
		font-weight: 600;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--color-text);
		margin-bottom: var(--space-3);
	}
	.empty-desc {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
		max-width: 40ch;
		margin: 0 auto var(--space-6);
	}
	.loading {
		text-align: center;
		padding: var(--space-16);
		font-family: var(--font-mono);
		color: var(--color-text-tertiary);
	}

	.folder-pick-zone {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-8) var(--space-6);
		border: 2px dashed var(--color-border-strong);
		border-radius: var(--radius-md);
		text-align: center;
	}
	:global(.folder-pick-icon-lucide) { color: var(--color-text-tertiary); margin-bottom: var(--space-2); }
	.folder-pick-label {
		font-family: var(--font-display);
		font-size: var(--text-md);
		font-weight: 600;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: var(--color-text);
	}
	.folder-pick-hint {
		font-size: var(--text-sm);
		color: var(--color-text-tertiary);
		margin-bottom: var(--space-2);
	}
	.folder-error {
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-danger);
	}

	.folder-connected {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
		background: var(--color-surface-sunken);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
	}
	.folder-info {
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}
	:global(.folder-check-icon) { color: var(--color-success, oklch(0.65 0.18 145)); flex-shrink: 0; }
	.folder-label {
		font-family: var(--font-display);
		font-size: 9px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--color-text-tertiary);
	}
	.folder-connected-name {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		color: var(--color-text);
	}
	:global(.folder-icon-sm-lucide) { color: var(--color-text-secondary); flex-shrink: 0; }
	.folder-change-btn {
		margin-left: auto;
		background: none;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		padding: 2px var(--space-3);
		font-family: var(--font-mono);
		font-size: var(--text-xs);
		color: var(--color-text-tertiary);
		cursor: pointer;
		transition: color var(--duration-fast) ease, border-color var(--duration-fast) ease;
	}
	.folder-change-btn:hover {
		color: var(--color-text);
		border-color: var(--color-border-strong);
	}
</style>
