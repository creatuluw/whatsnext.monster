<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Zap, FolderKanban, Settings } from 'lucide-svelte';
	import Breadcrumb from '$lib/components/Breadcrumb.svelte';
	import '../app.css';

	interface Props {
		children: Snippet;
	}

	let { children }: Props = $props();

	let headerHeight = $state('49px');

		function updateHeaderHeight() {
		const nav = document.querySelector('.nav') as HTMLElement | null;
		if (nav) {
			headerHeight = nav.offsetHeight + 'px';
		}
	}

	$effect(() => {
		updateHeaderHeight();
		window.addEventListener('resize', updateHeaderHeight);
		return () => window.removeEventListener('resize', updateHeaderHeight);
	});
</script>

<div class="app-shell" style="--header-height: {headerHeight}">
	<nav class="nav">
		<div class="nav-inner">
			<a href="/" class="nav-brand">
				<Zap size={20} class="brand-icon" />
				whatsnext.monster
			</a>
			<ul class="nav-links">
				<li><a href="/"><FolderKanban size={14} /> Projects</a></li>
				<li><a href="/settings/ai-providers"><Settings size={14} /> Settings</a></li>
			</ul>
		</div>
		<Breadcrumb />
	</nav>

	<main class="main-content">
		{@render children()}
	</main>
</div>

<style>
	.app-shell {
		min-height: 100vh;
		display: flex;
		flex-direction: column;
		width: 100vw;
		margin: 0 auto;
	}
	.nav {
		position: sticky;
		top: 0;
		z-index: 100;
		background: oklch(0.98 0.003 250 / 0.92);
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
		border-bottom: 1px solid var(--color-border);
		width: 100%;
	}
	.nav-inner {
		width: 100%;
		padding: var(--space-3) var(--gutter);
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.nav-brand {
		font-family: var(--font-display);
		font-size: var(--text-md);
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--color-text);
		text-decoration: none;
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}
	:global(.brand-icon) {
		color: var(--color-accent);
		flex-shrink: 0;
	}
	.nav-links {
		display: flex;
		gap: var(--space-1);
		list-style: none;
	}
	.nav-links a {
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 500;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--color-text-secondary);
		text-decoration: none;
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-xs);
		display: flex;
		align-items: center;
		gap: var(--space-1);
		transition: color var(--duration-fast) ease, background var(--duration-fast) ease;
	}
	.nav-links a:hover {
		color: var(--color-accent);
		background: var(--color-accent-muted);
	}
	.main-content {
		flex: 1;
		margin: 0 auto;
		padding: var(--space-8) var(--gutter);
		width: 97%;
	}
</style>
