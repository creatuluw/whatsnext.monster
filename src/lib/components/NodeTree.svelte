<script lang="ts">
	import { ChevronRight, FileText, Layers, CheckSquare, Plus, Info, CircleDot, SquarePen } from 'lucide-svelte';

	interface TreeNode {
		id: number;
		type: 'project-info' | 'prd' | 'feature' | 'task';
		title: string;
		description?: string;
		status?: string;
		priority?: string;
		taskNumber?: number;
		isBacklog?: boolean;
		children?: TreeNode[];
	}

	interface Props {
		tree: TreeNode[];
		projectInfo?: any;
		onnavigate?: (type: string, id: number) => void;
		onadd?: (parentId: number, parentType: string) => void;
		onaddroot?: (type: 'prd' | 'feature') => void;
		onprojectinfo?: () => void;
		projectId: number;
	}

	let { tree, projectInfo, onnavigate, onadd, onaddroot, onprojectinfo, projectId }: Props = $props();

	let expanded = $state<Set<string>>(new Set());

	let hasProjectInfo = $derived(!!(projectInfo?.vision || projectInfo?.problemStatement || projectInfo?.targetUsers || projectInfo?.keyBenefits || projectInfo?.techStack || projectInfo?.successMetrics));

	function toggle(key: string) {
		const next = new Set(expanded);
		if (next.has(key)) next.delete(key);
		else next.add(key);
		expanded = next;
	}

	function nodeKey(node: TreeNode): string {
		return `${node.type}-${node.id}`;
	}

	const typeConfig: Record<string, { icon: any; label: string; color: string }> = {
		'project-info': { icon: CircleDot, label: 'Project Info', color: 'oklch(0.65 0.18 55)' },
		prd: { icon: FileText, label: 'PRD', color: 'var(--color-spec-prd)' },
		feature: { icon: Layers, label: 'Feature', color: 'var(--color-spec-feature)' },
		task: { icon: CheckSquare, label: 'Task', color: 'var(--color-spec-task)' },
	};

	const statusColors: Record<string, string> = {
		draft: 'var(--color-text-tertiary)',
		review: 'var(--color-warning)',
		approved: 'var(--color-success)',
		'broken-down': 'var(--color-spec-feature)',
		pending: 'var(--color-text-tertiary)',
		'in-progress': 'oklch(0.62 0.14 250)',
		done: 'var(--color-success)',
		deferred: 'var(--color-warning)',
		cancelled: 'var(--color-danger)',
	};
</script>

<div class="ntree">
	{#if hasProjectInfo}
		<div class="ntree-master">
			<button class="ntree-node ntree-node-master" onclick={() => { if (onnavigate) onnavigate('project-info', projectInfo.id || 0); }}>
				<svelte:component this={typeConfig['project-info'].icon} size={14} class="node-type-icon" style="color: {typeConfig['project-info'].color}" />
				<span class="node-label">Project Info</span>
				{#if projectInfo.problemStatement}
					<span class="node-desc-preview">{projectInfo.problemStatement}</span>
				{/if}
				{#if onnavigate}
					<button class="node-action node-action-edit" onclick={(e) => { e.stopPropagation(); onnavigate('project-info', projectInfo.id || 0); }} title="Edit project info">
						<SquarePen size={12} />
					</button>
				{/if}
			</button>
		</div>
	{/if}

	{#if tree.length === 0 && !hasProjectInfo}
		<div class="ntree-empty">
			<p>No specs or tasks yet</p>
			{#if onprojectinfo}
				<button class="ntree-add-root ntree-add-project-info" onclick={onprojectinfo}>
					<Info size={14} />
					<span>Add Project Info</span>
				</button>
			{/if}
		</div>
	{:else if tree.length === 0 && hasProjectInfo}
		<div class="ntree-empty ntree-empty-subtle">
			{#if onaddroot}
				<button class="ntree-add-root" onclick={() => onaddroot('prd')}>
					<Plus size={14} />
					<span>Add PRD</span>
				</button>
			{/if}
		</div>
	{:else}
		<ol class="ntree-root">
			{#each tree as prd, i (prd.id)}
				{@const prdKey = nodeKey(prd)}
				{@const prdCfg = typeConfig[prd.type]}
				{@const prdExpanded = expanded.has(prdKey)}
				{@const prdIsVirtual = prd.id <= 0}
				{@const isLast = i === tree.length - 1 && !onaddroot}
				<li class:ntree-last={isLast}>
					<button class="ntree-node ntree-node-prd" class:ntree-node-expanded={prdExpanded} class:ntree-node-virtual={prdIsVirtual} onclick={() => toggle(prdKey)}>
						<span class="node-chevron" class:node-chevron-open={prdExpanded}>
							<ChevronRight size={14} />
						</span>
						{#if !prdIsVirtual}
							<a href="/projects/{projectId}/new-spec?type=prd" class="node-type-icon-link" style="color: {prdCfg.color}">
								<svelte:component this={prdCfg.icon} size={14} />
							</a>
							<a href="/projects/{projectId}/new-spec?type=prd" class="node-label node-label-link">{prd.title}</a>
						{:else}
							<svelte:component this={prdCfg.icon} size={14} class="node-type-icon" style="color: {prdCfg.color}" />
							<span class="node-label">{prd.title}</span>
						{/if}
						{#if prd.children}
							<span class="node-count">{prd.children.length}</span>
						{/if}
						{#if !prdIsVirtual && onadd}
							<button class="node-action" onclick={(e) => { e.stopPropagation(); onadd(prd.id, 'prd'); }} title="Add feature">
								<Plus size={12} />
							</button>
						{/if}
					</button>
					{#if prdExpanded && prd.children}
						<ol>
							{#each prd.children as feature, j (feature.id)}
								{@const featKey = nodeKey(feature)}
								{@const featCfg = typeConfig[feature.type]}
								{@const featExpanded = expanded.has(featKey)}
								{@const featIsLast = j === prd.children.length - 1 && !onadd}
								<li class:ntree-last={featIsLast}>
									<button class="ntree-node ntree-node-feature" class:ntree-node-expanded={featExpanded} onclick={() => toggle(featKey)}>
										<span class="node-chevron" class:node-chevron-open={featExpanded}>
											<ChevronRight size={14} />
										</span>
										<a href="/projects/{projectId}/new-spec?type=feature" class="node-type-icon-link" style="color: {featCfg.color}">
											<svelte:component this={featCfg.icon} size={14} />
										</a>
										<a href="/projects/{projectId}/new-spec?type=feature" class="node-label node-label-link">{feature.title}</a>
										{#if feature.children}
											<span class="node-count">{feature.children.length}</span>
										{/if}
										{#if onadd}
											<button class="node-action" onclick={(e) => { e.stopPropagation(); onadd(feature.id, 'feature'); }} title="Add task">
												<Plus size={12} />
											</button>
										{/if}
									</button>
									{#if featExpanded && feature.children}
										<ol>
											{#each feature.children as task, k (task.id)}
												{@const taskCfg = typeConfig[task.type]}
												{@const taskStatusColor = statusColors[task.status || ''] || 'var(--color-text-tertiary)'}
												{@const taskIsLast = k === feature.children.length - 1}
												<li class:ntree-last={taskIsLast}>
													<a href="/projects/{projectId}?task={task.id}" class="ntree-node ntree-node-task" onclick={(e) => { if (onnavigate) { e.preventDefault(); onnavigate('task', task.id); } }}>
														<svelte:component this={taskCfg.icon} size={12} class="node-type-icon" style="color: {taskCfg.color}" />
														<span class="task-number">#{task.taskNumber}</span>
														<span class="node-label node-label-task">{task.title}</span>
														<span class="task-status" style="color: {taskStatusColor}">{task.status}</span>
														{#if task.priority}
															<span class="task-priority task-priority-{task.priority}">{task.priority}</span>
														{/if}
													</a>
												</li>
											{/each}
										</ol>
									{/if}
								</li>
							{/each}
							{#if !prdIsVirtual && onadd}
								<li class="ntree-last ntree-add-item">
									<button class="ntree-add" onclick={() => onadd(prd.id, 'prd')} title="Add feature">
										<Plus size={12} />
										<span>Add feature</span>
									</button>
								</li>
							{/if}
						</ol>
					{/if}
				</li>
			{/each}
		</ol>
	{/if}
</div>

<style>
	.ntree {
		padding: var(--space-4) 0;
	}

	.ntree-master {
		margin-bottom: var(--space-2);
	}

	.ntree-node-master {
		background: oklch(0.97 0.012 55);
		border-color: oklch(0.82 0.06 55);
		padding: var(--space-3) var(--space-3);
	}

	.ntree-node-master:hover {
		background: oklch(0.95 0.02 55);
		border-color: oklch(0.72 0.12 55);
	}

	.node-desc-preview {
		font-family: var(--font-body);
		font-size: 11px;
		color: var(--color-text-tertiary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		max-width: 200px;
		flex-shrink: 1;
	}

	.ntree-empty-subtle {
		padding: var(--space-4);
	}

	.ntree-empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-4);
		padding: var(--space-8);
		text-align: center;
		color: var(--color-text-tertiary);
	}
	.ntree-empty p { font-size: var(--text-sm); margin: 0; }

	:global(.ntree-root),
	.ntree ol {
		list-style: none;
		margin: 0;
		padding: 0;
		margin-left: 28px;
		counter-reset: item;
	}
	.ntree-root { margin-left: 0; }

	.ntree li {
		list-style-type: none;
		margin: var(--space-2) 0 var(--space-2) var(--space-3);
		position: relative;
	}

	.ntree li::before {
		content: "";
		counter-increment: item;
		position: absolute;
		top: -10px;
		left: -28px;
		border-left: 1px solid var(--color-border);
		border-bottom: 1px solid var(--color-border);
		width: 28px;
		height: 15px;
		border-bottom-left-radius: var(--radius-sm);
	}
	.ntree li::after {
		position: absolute;
		content: "";
		top: 5px;
		left: -28px;
		border-left: 1px solid var(--color-border);
		width: 28px;
		height: calc(100% - 5px);
	}
	.ntree li.ntree-last::after { display: none; }

	.ntree-node {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		transition: background var(--duration-fast) ease, border-color var(--duration-fast) ease;
		width: 100%;
		text-align: left;
		font-family: var(--font-body);
		font-size: var(--text-sm);
		cursor: pointer;
		background: transparent;
		color: inherit;
	}
	.ntree-node:hover {
		background: var(--color-surface-raised);
		border-color: var(--color-border-strong);
	}

	.ntree-node-prd {
		background: oklch(0.97 0.008 250 / 0.5);
	}
	.ntree-node-prd.ntree-node-expanded {
		background: oklch(0.955 0.01 250);
	}
	.ntree-node-prd.ntree-node-virtual {
		opacity: 0.7;
	}
	.ntree-node-feature {
		background: oklch(0.58 0.14 175 / 0.03);
	}
	.ntree-node-feature.ntree-node-expanded {
		background: oklch(0.58 0.14 175 / 0.07);
	}
	.ntree-node-task {
		text-decoration: none;
		color: inherit;
	}
	.ntree-node-task:hover {
		background: var(--color-surface-raised);
	}

	.node-chevron {
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--color-text-tertiary);
		flex-shrink: 0;
		transition: transform var(--duration-fast) ease;
	}
	.node-chevron-open { transform: rotate(90deg); }

	:global(.node-type-icon) { flex-shrink: 0; }

	.node-type-icon-link {
		flex-shrink: 0;
		color: inherit;
		text-decoration: none;
	}
	.node-type-icon-link:hover { opacity: 0.8; }

	.node-label-link {
		font-family: var(--font-display);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--color-text);
		text-decoration: none;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		text-transform: uppercase;
		letter-spacing: 0.02em;
	}
	.node-label-link:hover { text-decoration: underline; }

	.node-label {
		font-family: var(--font-display);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--color-text);
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		text-transform: uppercase;
		letter-spacing: 0.02em;
	}
	.node-label-task { text-transform: none; letter-spacing: 0; }

	.node-count {
		font-family: var(--font-mono);
		font-size: 9px;
		color: var(--color-text-tertiary);
		background: var(--color-surface-sunken);
		padding: 1px 6px;
		border-radius: var(--radius-full);
		border: 1px solid var(--color-border);
		flex-shrink: 0;
	}

	.node-action {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 22px;
		height: 22px;
		background: none;
		border: 1px solid transparent;
		border-radius: var(--radius-xs);
		cursor: pointer;
		flex-shrink: 0;
		opacity: 0;
		transition: opacity var(--duration-fast) ease, background var(--duration-fast) ease, border-color var(--duration-fast) ease;
		color: var(--color-text-tertiary);
	}
	.ntree-node:hover .node-action,
	.node-action:focus-visible { opacity: 1; }
	.node-action:hover {
		background: var(--color-surface-sunken);
		border-color: var(--color-border);
	}
	.node-action:focus-visible {
		opacity: 1;
		outline: 2px solid var(--color-accent);
		outline-offset: 1px;
	}

	.task-number {
		font-family: var(--font-mono);
		font-size: 10px;
		color: var(--color-accent);
		background: var(--color-accent-muted);
		padding: 1px 4px;
		border-radius: var(--radius-xs);
		border: 1px solid var(--color-accent-muted);
		flex-shrink: 0;
	}
	.task-status {
		font-family: var(--font-mono);
		font-size: 9px;
		letter-spacing: 0.04em;
		flex-shrink: 0;
	}
	.task-priority {
		font-family: var(--font-mono);
		font-size: 9px;
		padding: 1px var(--space-2);
		border-radius: var(--radius-xs);
		flex-shrink: 0;
		text-transform: capitalize;
	}
	.task-priority-high {
		background: oklch(0.58 0.17 22 / 0.1);
		color: var(--color-danger);
		border: 1px solid oklch(0.58 0.17 22 / 0.3);
	}
	.task-priority-medium {
		background: oklch(0.76 0.13 80 / 0.1);
		color: var(--color-warning);
		border: 1px solid oklch(0.76 0.13 80 / 0.3);
	}
	.task-priority-low {
		background: oklch(0.68 0.14 160 / 0.1);
		color: var(--color-success);
		border: 1px solid oklch(0.68 0.14 160 / 0.3);
	}

	.ntree-add,
	.ntree-add-root {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-4);
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		line-height: 1.4;
		cursor: pointer;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		background: transparent;
		color: var(--color-text-secondary);
		transition: transform var(--duration-fast) var(--ease-out-expo),
			background var(--duration-fast) ease,
			color var(--duration-fast) ease,
			border-color var(--duration-fast) ease;
	}
	.ntree-add:hover,
	.ntree-add-root:hover {
		border-color: var(--color-accent);
		color: var(--color-accent);
		background: var(--color-accent-muted);
	}
	.ntree-add:focus-visible,
	.ntree-add-root:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 2px;
	}
	.ntree-add:active,
	.ntree-add-root:active {
		transform: scale(0.97);
	}
	.ntree-add-project-info {
		background: var(--color-accent);
		color: var(--color-text-on-accent);
		border-color: var(--color-accent);
	}
	.ntree-add-project-info:hover {
		background: var(--color-accent-dark);
		border-color: var(--color-accent-dark);
		color: var(--color-text-on-accent);
	}
	.ntree-add-item::before,
	.ntree-add-item::after {
		border-left-style: dashed !important;
	}

	.ntree-empty-actions {
		display: flex;
		gap: var(--space-2);
	}
</style>