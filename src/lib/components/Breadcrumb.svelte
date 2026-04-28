<script lang="ts">
	import { page } from '$app/stores';
	import { ChevronRight } from 'lucide-svelte';

	const labelMap: Record<string, string> = {
		projects: 'Projects',
		settings: 'Settings',
		'ai-providers': 'AI Providers',
		backlog: 'Backlog',
		complexity: 'Complexity',
		export: 'Export',
		'new-spec': 'New Spec',
		'parse-prd': 'Parse PRD',
		setup: 'Setup'
	};

	let projectName = $state('');

	$effect(() => {
		const path = $page.url.pathname;
		const match = path.match(/\/projects\/(\d+)/);
		if (match) {
			fetch(`/api/projects/${match[1]}`)
				.then(r => r.json())
				.then(data => { projectName = data?.name || ''; })
				.catch(() => { projectName = ''; });
		} else {
			projectName = '';
		}
	});

	const parentRedirects: Record<string, string> = {
		settings: '/settings/ai-providers'
	};

	let crumbs = $derived.by(() => {
		const path = $page.url.pathname;
		const parts = path.split('/').filter(Boolean);
		if (parts.length === 0) return [];

		const result: { label: string; href: string }[] = [];
		let href = '';
		let inProject = false;

		for (let i = 0; i < parts.length; i++) {
			href += '/' + parts[i];

			if (parts[i] === 'projects') {
				result.push({ label: 'Projects', href: '/' });
				inProject = true;
				continue;
			}

			if (/^\d+$/.test(parts[i]) && inProject) {
				result.push({
					label: projectName || `#${parts[i]}`,
					href
				});
				continue;
			}

			inProject = false;
			const isLast = i === parts.length - 1;
			const crumbHref = !isLast && parentRedirects[parts[i]] ? parentRedirects[parts[i]] : href;
			result.push({ label: labelMap[parts[i]] || parts[i], href: crumbHref });
		}

		return result;
	});
</script>

{#if crumbs.length > 0}
	<div class="breadcrumb-bar">
		<ol class="breadcrumb">
			{#each crumbs as crumb, i}
				<li>
					{#if i < crumbs.length - 1}
						<a href={crumb.href}>{crumb.label}</a>
						<ChevronRight size={12} class="separator" />
					{:else}
						<span class="breadcrumb-current">{crumb.label}</span>
					{/if}
				</li>
			{/each}
		</ol>
	</div>
{/if}

<style>
	.breadcrumb-bar {
		border-bottom: 1px solid var(--color-border);
		background: var(--color-surface-sunken);
	}

	.breadcrumb {
		display: flex;
		align-items: center;
		list-style: none;
		padding: var(--space-1) var(--gutter);
		gap: 0;
	}

	.breadcrumb li {
		display: flex;
		align-items: center;
		gap: 0;
	}

	.breadcrumb a {
		font-family: var(--font-display);
		font-size: 0.6rem;
		font-weight: 500;
		letter-spacing: 0.03em;
		color: var(--color-text-secondary);
		text-decoration: none;
		padding: 0;
		transition: color var(--duration-fast) ease;
		white-space: nowrap;
	}

	.breadcrumb a:hover {
		color: var(--color-accent);
	}

	.separator {
		color: var(--color-text-tertiary);
		margin: 0 var(--space-1);
		flex-shrink: 0;
	}

	.breadcrumb-current {
		font-family: var(--font-display);
		font-size: 0.6rem;
		font-weight: 600;
		letter-spacing: 0.03em;
		color: var(--color-text);
		white-space: nowrap;
	}
</style>