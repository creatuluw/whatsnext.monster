<script lang="ts">
	import { X, Sparkles, FileText, Layers, CheckSquare, Send, MessageSquare, BarChart3, Save, RotateCcw, CircleDot, FolderSearch, Lightbulb, Compass } from 'lucide-svelte';
	import { renderMarkdown } from '$lib/markdown';
	import { browser } from '$app/environment';

	let {
		projectId,
		editType = $bindable(),
		editId = $bindable(),
		editOpen = $bindable(false),
		editParentId = $bindable(0),
		onsave
	}: {
		projectId: number;
		editType?: 'project-info' | 'prd' | 'feature' | 'task';
		editId?: number;
		editOpen?: boolean;
		editParentId?: number;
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

	let originalData = $state<{ title: string; description: string; content: string; status: string; priority: string; details: string; testStrategy: string } | null>(null);

	let llmMessages: { role: 'user' | 'assistant'; content: string }[] = $state([]);
	let llmInput = $state('');
	let llmLoading = $state(false);
	let llmMode = $state<'assist' | 'rewrite' | 'analyze' | 'generate-project-info' | 'ideation' | 'guide-spec'>('assist');
	let llmTicker = $state('');

	let messagesContainer: HTMLDivElement | undefined = $state();

	let panelsContainer: HTMLDivElement | undefined = $state();
	let splitPercent = $state(68);
	let resizing = $state(false);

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
	let isNew = $derived(!editId && editType !== 'project-info');
	let hasContent = $derived(!!(content.trim() || description.trim() || title.trim()));
	let showIdeation = $derived(
		(editType === 'prd' || editType === 'feature') && isNew && !hasContent
	);
	let isDirty = $derived(editType === 'project-info'
		? !!(vision || targetUsers || problemStatement || keyBenefits || techStack || successMetrics || competitors || constraints)
		: isNew
			? !!(title || description || content || details || testStrategy)
			: originalData !== null && (
		title !== originalData.title ||
		description !== originalData.description ||
		content !== originalData.content ||
		status !== originalData.status ||
		priority !== originalData.priority ||
		details !== originalData.details ||
		testStrategy !== originalData.testStrategy
	));

	$effect(() => {
		if (editOpen && editType && (editId || editType === 'project-info' || isNew)) {
			loadItem(editType, editId || 0);
		}
	});

	$effect(() => {
		if (llmLoading && messagesContainer) {
			messagesContainer.scrollTop = messagesContainer.scrollHeight;
		}
	});

	async function loadItem(type: 'project-info' | 'prd' | 'feature' | 'task', id: number) {
		loading = true;
		llmMessages = [];
		llmInput = '';
		if (type === 'project-info') {
			llmMode = 'generate-project-info';
		} else {
			llmMode = 'assist';
		}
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
			} else if (!id && (type === 'prd' || type === 'feature' || type === 'task')) {
				title = ''; description = ''; content = '';
				status = type === 'task' ? 'pending' : 'draft';
				priority = type === 'task' ? 'medium' : '';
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
			originalData = { title, description, content, status, priority, details, testStrategy };
		} catch (e) {
			console.error('Failed to load item:', e);
		}
		loading = false;
	}

	async function handleSave() {
		if (!editType || saving) return;
		if (editType === 'project-info' && !title) return;
		if (editType !== 'project-info' && !editId && !title.trim()) return;
		saving = true;
		try {
			if (editType === 'project-info') {
				await fetch(`/api/projects/${projectId}/project-info`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ vision, targetUsers, problemStatement, keyBenefits, techStack, successMetrics, competitors, constraints })
				});
			} else if ((editType === 'prd' || editType === 'feature') && !editId) {
				const body: Record<string, any> = {
					title: title.trim(),
					description: description.trim(),
					content: content.trim(),
					type: editType,
				};
				if (editParentId) body.parentId = editParentId;
				const res = await fetch(`/api/projects/${projectId}/specs`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(body)
				});
				const created = await res.json();
				if (created?.id) editId = created.id;
			} else if (editType === 'prd' || editType === 'feature') {
				await fetch(`/api/projects/${projectId}/specs/${editId}`, {
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ title, description, content, status })
				});
			} else if (editType === 'task' && !editId) {
				const body: Record<string, any> = {
					title: title.trim(),
					description: description.trim(),
					priority: priority || 'medium',
				};
				if (editParentId) body.featureId = editParentId;
				const res = await fetch(`/api/projects/${projectId}/tasks`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(body)
				});
				const created = await res.json();
				if (created?.id) editId = created.id;
			} else {
				await fetch(`/api/projects/${projectId}/tasks/${editId}`, {
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ title, description, status, priority, details, testStrategy })
				});
			}
			originalData = { title, description, content, status, priority, details, testStrategy };
		} catch (e) {
			console.error('Failed to save:', e);
		}
		saving = false;
		onsave?.();
	}

	function handleClose() {
		editOpen = false;
	}

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			handleClose();
		}
	}

	function startResize(e: MouseEvent) {
		e.preventDefault();
		resizing = true;
		const startX = e.clientX;
		const startPercent = splitPercent;
		const containerWidth = panelsContainer?.offsetWidth || 1;

		function onMove(ev: MouseEvent) {
			const delta = ev.clientX - startX;
			const newPercent = startPercent + (delta / containerWidth) * 100;
			splitPercent = Math.min(85, Math.max(25, newPercent));
		}

		function onUp() {
			resizing = false;
			window.removeEventListener('mousemove', onMove);
			window.removeEventListener('mouseup', onUp);
			document.body.style.cursor = '';
			document.body.style.userSelect = '';
		}

		document.body.style.cursor = 'col-resize';
		document.body.style.userSelect = 'none';
		window.addEventListener('mousemove', onMove);
		window.addEventListener('mouseup', onUp);
	}

	async function sendLLM() {
		if (!llmInput.trim() || llmLoading) return;
		const msg = llmInput.trim();
		llmInput = '';
		llmMessages = [...llmMessages, { role: 'user', content: msg }];
		llmLoading = true;
		try {
			const reqBody: Record<string, any> = {
				message: msg,
				context: llmContext,
				mode: llmMode === 'ideation' ? 'ideation' : llmMode,
				specType: editType === 'project-info' ? 'project-info' : editType
			};
			if (llmMode === 'ideation' || llmMode === 'guide-spec') {
				reqBody.chatHistory = llmMessages.slice(0, -1);
			}
			const res = await fetch(`/api/projects/${projectId}/llm-chat`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(reqBody),
				signal: AbortSignal.timeout(120000)
			});
			const data = await res.json();
			const response = data.response;
			llmMessages = [...llmMessages, { role: 'assistant' as const, content: response }];
			parseAndApplyFormFill(response);
		} catch {
			llmMessages = [...llmMessages, { role: 'assistant' as const, content: 'Error: Could not get response.' }];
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
				}),
				signal: AbortSignal.timeout(120000)
			});
			const data = await res.json();
			const response = data.response;
			llmMessages = [...llmMessages, { role: 'assistant' as const, content: response }];
			parseAndApplyFormFill(response);
		} catch {
			llmMessages = [...llmMessages, { role: 'assistant' as const, content: 'Error: Could not get response.' }];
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
				headers: { 'Content-Type': 'application/json' },
				signal: AbortSignal.timeout(120000)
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
			parseAndApplyFormFill(fullText);
		} catch {
			llmMessages = [...llmMessages, { role: 'assistant' as const, content: 'Error: Could not connect to analysis endpoint.' }];
		}
		llmLoading = false;
		llmTicker = '';
	}

	async function startIdeation() {
		llmMode = 'ideation';
		llmMessages = [];
		llmLoading = true;
		llmTicker = 'Checking AI availability...';
		llmMessages = [{ role: 'user' as const, content: `Brainstorm ${editType === 'feature' ? 'feature' : 'PRD'} directions based on the codebase and existing work.` }];
		try {
			const statusRes = await fetch(`/api/projects/${projectId}/ai-status`, { signal: AbortSignal.timeout(10000) });
			const statusData = await statusRes.json();
			if (!statusData.available) {
				llmMessages = [...llmMessages, { role: 'assistant' as const, content: `Error: ${statusData.error || 'No AI provider available.'}` }];
				llmLoading = false;
				llmTicker = '';
				return;
			}
			llmTicker = `Using ${statusData.source === 'opencode' ? 'OpenCode' : statusData.source === 'project-provider' ? 'project AI provider' : 'fallback AI provider'}...`;
			await new Promise(r => setTimeout(r, 200));
			llmTicker = 'Analyzing codebase and project context...';
			const res = await fetch(`/api/projects/${projectId}/ideation`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ specType: editType === 'feature' ? 'feature' : 'prd', parentId: editParentId || undefined }),
				signal: AbortSignal.timeout(300000)
			});
			if (!res.ok) {
				const data = await res.json().catch(() => ({}));
				llmMessages = [...llmMessages, { role: 'assistant' as const, content: `Error: ${data.message || 'Could not start ideation.'}` }];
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
		} catch (e: any) {
			const msg = e?.name === 'TimeoutError' || e?.name === 'AbortError'
				? 'Error: AI request timed out. The provider may be slow to start — try again in a moment.'
				: `Error: Could not connect to ideation endpoint. ${e?.message || ''}`;
			llmMessages = [...llmMessages, { role: 'assistant' as const, content: msg }];
		}
		llmLoading = false;
		llmTicker = '';
	}

	async function startGuideMe() {
		llmMode = 'guide-spec';
		llmMessages = [];
		llmLoading = true;
		const userMsg = `I want to create a new ${editType || 'PRD'}. Please guide me through it step by step.`;
		try {
			const res = await fetch(`/api/projects/${projectId}/llm-chat`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					message: userMsg,
					context: llmContext,
					mode: 'guide-spec',
					specType: editType || 'prd'
				}),
				signal: AbortSignal.timeout(120000)
			});
			const data = await res.json();
			const response = data.response;
			llmMessages = [
				{ role: 'user' as const, content: userMsg },
				{ role: 'assistant' as const, content: response }
			];
			parseAndApplyFormFill(response);
		} catch {
			llmMessages = [...llmMessages, { role: 'assistant' as const, content: 'Error: Could not start the interview. Please try again.' }];
		}
		llmLoading = false;
	}

	function extractGuideOptions(text: string): { letter: string; label: string }[] {
		const cleanText = stripFormFillBlock(text);
		const options: { letter: string; label: string }[] = [];
		const regex = /^([A-Z])\)\s*(.+)$/gm;
		let match;
		while ((match = regex.exec(cleanText)) !== null) {
			options.push({ letter: match[1], label: match[2].trim() });
		}
		return options;
	}

	function getGuideDisplayContent(text: string): string {
		let clean = stripFormFillBlock(text);
		clean = clean.replace(/^[A-Z]\)\s*.+$/gm, '');
		clean = clean.replace(/\n{3,}/g, '\n\n');
		return clean.trim();
	}

	function clickGuideOption(text: string) {
		if (llmLoading) return;
		llmInput = text;
		sendLLM();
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
			const response = data.response;
			llmMessages = [...llmMessages, { role: 'assistant' as const, content: response }];
			parseAndApplyFormFill(response);
		} catch {
			llmMessages = [...llmMessages, { role: 'assistant' as const, content: 'Error: Could not get response.' }];
		}
		llmLoading = false;
		llmMode = 'assist';
	}

	function parseAndApplyFormFill(msgContent: string): boolean {
		const fillMatch = msgContent.match(/___FORM_FILL___([\s\S]*?)___END_FILL___/);
		if (!fillMatch) return false;
		const text = fillMatch[1].trim();

		if (editType === 'project-info') {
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
		} else if (editType === 'task') {
			const taskFields: [string, (v: string) => void][] = [
				['TITLE', (v) => title = v],
				['DESCRIPTION', (v) => description = v],
				['DETAILS', (v) => details = v],
				['TEST_STRATEGY', (v) => testStrategy = v],
				['PRIORITY', (v) => priority = v],
			];
			for (const [key, setter] of taskFields) {
				const m = text.match(new RegExp(`${key}:\\s*([\\s\\S]*?)(?=\\n[A-Z_]+:|$)`));
				if (m) setter(m[1].trim());
			}
		} else {
			const specFields: [string, (v: string) => void][] = [
				['TITLE', (v) => title = v],
				['DESCRIPTION', (v) => description = v],
				['CONTENT', (v) => content = v],
			];
			for (const [key, setter] of specFields) {
				const m = text.match(new RegExp(`${key}:\\s*([\\s\\S]*?)(?=\\n[A-Z_]+:|$)`));
				if (m) setter(m[1].trim());
			}
		}
		return true;
	}

	function stripFormFillBlock(msgContent: string): string {
		return msgContent
			.replace(/___FORM_FILL___[\s\S]*?___END_FILL___/g, '')
			.replace(/___STATUS___([^\n]*)\n?/g, '')
			.trim();
	}

	function getDisplayContent(msgContent: string): string {
		return stripFormFillBlock(msgContent);
	}

	function hasFormFill(msgContent: string): boolean {
		return /___FORM_FILL___[\s\S]*?___END_FILL___/.test(msgContent);
	}

	function applyLLMResponse(msgContent: string) {
		if (parseAndApplyFormFill(msgContent)) return;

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
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div class="adrawer-backdrop" onclick={handleClose} role="dialog" aria-modal="true" onkeydown={handleKeydown}>
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div class="adrawer-container" onclick={(e: MouseEvent) => e.stopPropagation()}>
			<div class="adrawer-topbar">
				<div class="adrawer-topbar-left">
					{#if !loading}
						{#if isNew}
							<input class="adrawer-title-input" type="text" bind:value={title} placeholder={`New ${(editType || 'item').replace('-', ' ')}`} />
						{:else if title}
							<span class="adrawer-topbar-title">{title}</span>
						{/if}
					{/if}
					{#if isDirty && !saving}
						<button class="adrawer-action-btn adrawer-action-save" onclick={handleSave} title="Save (unsaved changes)" style="--action-color: {config.color};">
							<Save size={14} />
							<span>Save</span>
						</button>
					{/if}
				</div>
				<div class="adrawer-topbar-center">
					<span class="adrawer-assistant-title"><Sparkles size={14} /> AI Assistant</span>
					<div class="adrawer-assistant-modes">
						{#if editType === 'project-info'}
							<button class="amode-btn active" onclick={generateProjectInfo} title="Guide me" aria-label="Generate project info">
								<Sparkles size={12} />
							</button>
						{:else}
							<button class="amode-btn" class:active={llmMode === 'assist'} onclick={() => llmMode = 'assist'} title="Chat" aria-label="Chat mode">
								<MessageSquare size={12} />
							</button>
							{#if showIdeation}
								<button class="amode-btn" class:active={llmMode === 'guide-spec'} onclick={startGuideMe} title="Guide Me" aria-label="Guide Me">
									<Compass size={12} />
								</button>
								<button class="amode-btn" onclick={startIdeation} title="Ideation" aria-label="Ideation">
									<Lightbulb size={12} />
								</button>
							{:else}
								<button class="amode-btn" onclick={() => quickAction('rewrite')} title="Rewrite" aria-label="Rewrite">
									<Sparkles size={12} />
								</button>
							{/if}
							<button class="amode-btn" onclick={() => quickAction('analyze')} title="Analyze" aria-label="Analyze">
								<BarChart3 size={12} />
							</button>
						{/if}
					</div>
				</div>
				<button class="adrawer-close-btn" onclick={handleClose} title="Close" aria-label="Close drawer">
					<X size={16} />
				</button>
			</div>
			<div class="adrawer-panels" bind:this={panelsContainer}>
				<div class="adrawer-document" style="flex: 0 0 {splitPercent}%">

				{#if loading}
					<div class="adrawer-body-skeleton">
						<div class="skeleton-bar"></div>
						<div class="skeleton-bar short"></div>
						<div class="skeleton-bar"></div>
						<div class="skeleton-bar"></div>
						<div class="skeleton-bar short"></div>
					</div>
				{:else}
					<div class="adrawer-body">
						{#if editType === 'project-info'}
							<div class="adrawer-meta-row">
								<div class="adrawer-meta-field">
									<label class="adrawer-label" for="ad-vision">Vision</label>
									<input id="ad-vision" type="text" class="adrawer-input" bind:value={vision} placeholder="What is the project's long-term vision?" />
								</div>
							</div>
							<div class="adrawer-content-field">
								<label class="adrawer-label" for="ad-problem">Problem Statement</label>
								<textarea id="ad-problem" class="adrawer-textarea" bind:value={problemStatement} placeholder="What problem does this project solve?" style="min-height:100px"></textarea>
							</div>
							<div class="adrawer-meta-row">
								<div class="adrawer-meta-field">
									<label class="adrawer-label" for="ad-target-users">Target Users</label>
									<input id="ad-target-users" type="text" class="adrawer-input" bind:value={targetUsers} placeholder="Who are the primary users?" />
								</div>
								<div class="adrawer-meta-field">
									<label class="adrawer-label" for="ad-tech-stack">Tech Stack</label>
									<input id="ad-tech-stack" type="text" class="adrawer-input" bind:value={techStack} placeholder="Technologies, frameworks, tools" />
								</div>
							</div>
							<div class="adrawer-content-field">
								<label class="adrawer-label" for="ad-key-benefits">Key Benefits</label>
								<textarea id="ad-key-benefits" class="adrawer-textarea" bind:value={keyBenefits} placeholder="What are the main benefits for users?" style="min-height:80px"></textarea>
							</div>
							<div class="adrawer-content-field">
								<label class="adrawer-label" for="ad-success">Success Metrics</label>
								<textarea id="ad-success" class="adrawer-textarea" bind:value={successMetrics} placeholder="How will success be measured?" style="min-height:80px"></textarea>
							</div>
							<div class="adrawer-meta-row">
								<div class="adrawer-meta-field">
									<label class="adrawer-label" for="ad-competitors">Competitors</label>
									<input id="ad-competitors" type="text" class="adrawer-input" bind:value={competitors} placeholder="Existing alternatives or competitors" />
								</div>
							</div>
							<div class="adrawer-content-field adrawer-content-field-sm">
								<label class="adrawer-label" for="ad-constraints">Constraints</label>
								<textarea id="ad-constraints" class="adrawer-textarea" bind:value={constraints} placeholder="Technical, business, or resource constraints" style="min-height:80px"></textarea>
							</div>
						{:else}
						{#if isNew}
							<div class="adrawer-meta-row">
								<div class="adrawer-meta-field">
									<label class="adrawer-label" for="ad-new-title">Title</label>
									<input id="ad-new-title" type="text" class="adrawer-input" bind:value={title} placeholder={`${editType === 'task' ? 'Task' : editType === 'feature' ? 'Feature' : 'PRD'} title`} />
								</div>
							</div>
						{/if}
						<div class="adrawer-meta-row">
							<div class="adrawer-meta-field">
								<label class="adrawer-label" for="ad-desc">Description</label>
								<input id="ad-desc" type="text" class="adrawer-input" bind:value={description} placeholder="Brief description" />
							</div>
							{#if editType === 'prd' || editType === 'feature'}
								<div class="adrawer-meta-field adrawer-meta-field-sm">
									<label class="adrawer-label" for="ad-status">Status</label>
									<select id="ad-status" class="adrawer-select" bind:value={status}>
										<option value="draft">Draft</option>
										<option value="review">Review</option>
										<option value="approved">Approved</option>
										<option value="broken-down">Broken Down</option>
									</select>
								</div>
							{:else}
								<div class="adrawer-meta-field adrawer-meta-field-sm">
									<label class="adrawer-label" for="ad-task-status">Status</label>
									<select id="ad-task-status" class="adrawer-select" bind:value={status}>
										<option value="pending">Pending</option>
										<option value="in-progress">In Progress</option>
										<option value="review">Review</option>
										<option value="done">Done</option>
										<option value="deferred">Deferred</option>
										<option value="cancelled">Cancelled</option>
									</select>
								</div>
								<div class="adrawer-meta-field adrawer-meta-field-sm">
									<label class="adrawer-label" for="ad-priority">Priority</label>
									<select id="ad-priority" class="adrawer-select" bind:value={priority}>
										<option value="high">High</option>
										<option value="medium">Medium</option>
										<option value="low">Low</option>
									</select>
								</div>
							{/if}
						</div>

						{#if editType === 'prd' || editType === 'feature'}
							<div class="adrawer-content-field">
								<label class="adrawer-label" for="ad-content">Content</label>
								<textarea id="ad-content" class="adrawer-textarea" bind:value={content} placeholder="Write your spec content here..."></textarea>
							</div>
						{:else}
							<div class="adrawer-content-field">
								<label class="adrawer-label" for="ad-details">Implementation Details</label>
								<textarea id="ad-details" class="adrawer-textarea" bind:value={details} placeholder="Implementation details..."></textarea>
							</div>
							<div class="adrawer-content-field adrawer-content-field-sm">
								<label class="adrawer-label" for="ad-test">Test Strategy</label>
								<textarea id="ad-test" class="adrawer-textarea" bind:value={testStrategy} placeholder="How to test this..."></textarea>
							</div>
						{/if}
						{/if}
					</div>

					{#if isDirty}
						<div class="adrawer-unsaved-bar">
							<span class="adrawer-unsaved-dot"></span>
							<span>Unsaved changes</span>
							<button class="adrawer-bar-save" onclick={handleSave} disabled={saving} style="background: {config.color};">
								{saving ? 'Saving...' : 'Save'}
							</button>
						</div>
					{/if}
				{/if}
			</div>

			<div class="adrawer-resize-handle" class:adrawer-resize-active={resizing} onmousedown={startResize} role="separator" aria-orientation="vertical"></div>

			<div class="adrawer-assistant" style="flex: 0 0 calc({100 - splitPercent}% - 5px)">
				{#if llmLoading}
					<div class="adrawer-birds-bg">
						{#if BirdsFlockingModule}
							<BirdsFlockingModule />
						{/if}
					</div>
				{/if}
				<div class="adrawer-assistant-messages" bind:this={messagesContainer}>
					{#if llmMessages.length === 0}
						<div class="adrawer-assistant-empty">
							<div class="adrawer-assistant-empty-icon">
								<Sparkles size={20} />
							</div>
							{#if editType === 'project-info'}
								<p>Let the AI guide you through defining your project information, or analyze an existing codebase.</p>
								<div class="adrawer-assistant-quick">
									<button class="aquick-btn" onclick={generateProjectInfo}>
										<Sparkles size={11} /> Guide Me
									</button>
									<button class="aquick-btn" onclick={analyzeCodebase}>
										<FolderSearch size={11} /> Analyze Codebase
									</button>
								</div>
							{:else if showIdeation}
								<p>Create your new {editType} with guided AI assistance or brainstorm ideas.</p>
								<div class="adrawer-assistant-quick">
									<button class="aquick-btn aquick-btn-guide" onclick={startGuideMe}>
										<Compass size={11} /> Guide Me
									</button>
									<button class="aquick-btn" onclick={startIdeation}>
										<Lightbulb size={11} /> Ideation
									</button>
									<button class="aquick-btn" onclick={() => quickAction('analyze')}>
										<BarChart3 size={11} /> Analyze
									</button>
								</div>
							{:else}
								<p>Ask for rewrites, analysis, or feedback on this {editType || 'document'}.</p>
								<div class="adrawer-assistant-quick">
									<button class="aquick-btn" onclick={() => quickAction('rewrite')}>
										<Sparkles size={11} /> Rewrite
									</button>
									<button class="aquick-btn" onclick={() => quickAction('analyze')}>
										<BarChart3 size={11} /> Analyze
									</button>
								</div>
							{/if}
						</div>
					{/if}
					{#each llmMessages as msg, i}
						<div class="amsg {msg.role}">
							<div class="amsg-header">
								<span class="amsg-role">{msg.role === 'user' ? 'You' : 'AI'}</span>
								{#if msg.role === 'assistant'}
									{#if hasFormFill(msg.content)}
										<span class="amsg-filled-badge">Auto-filled</span>
									{:else}
										<button class="amsg-apply" onclick={() => applyLLMResponse(msg.content)} title="Apply to document">
											Apply
										</button>
									{/if}
								{/if}
							</div>
							{#if msg.role === 'user'}
								<p>{msg.content}</p>
							{:else}
								<div class="amsg-md">{@html renderMarkdown(llmMode === 'guide-spec' ? getGuideDisplayContent(msg.content) : getDisplayContent(msg.content))}</div>
								{#if llmMode === 'guide-spec' && i === llmMessages.length - 1}
									{@const options = extractGuideOptions(msg.content)}
									{#if options.length > 0}
										<div class="aguide-options">
											{#each options as opt}
												<button class="aguide-option" onclick={() => clickGuideOption(`${opt.letter}) ${opt.label}`)} disabled={llmLoading}>
													{opt.label}
												</button>
											{/each}
										</div>
									{/if}
								{/if}
							{/if}
						</div>
					{/each}
					{#if llmLoading}
						<div class="amsg assistant">
							<span class="amsg-role">AI</span>
							<div class="atyping">
								<span class="aspinner"></span>
								<span>{llmTicker || 'Thinking...'}</span>
							</div>
						</div>
					{/if}
				</div>
				<div class="adrawer-assistant-input">
					{#if llmMode === 'guide-spec' && llmMessages.length >= 4 && !llmLoading}
						<button class="aguide-generate" onclick={() => { llmInput = 'generate'; sendLLM(); }}>
							Generate
						</button>
					{/if}
					<input
						type="text"
						placeholder="Type your message..."
						bind:value={llmInput}
						onkeydown={(e) => { if (e.key === 'Enter') sendLLM(); }}
						disabled={llmLoading}
					/>
					<button class="asend-btn" onclick={sendLLM} disabled={llmLoading || !llmInput.trim()} aria-label="Send message">
						<Send size={14} />
					</button>
				</div>
			</div>
		</div>
	</div>
	</div>
{/if}

<style>
	.adrawer-backdrop {
		position: fixed;
		inset: 0;
		z-index: 1000;
		display: flex;
		justify-content: center;
		align-items: stretch;
		background: oklch(0.14 0.01 250 / 0.55);
		backdrop-filter: blur(6px);
		-webkit-backdrop-filter: blur(6px);
		animation: adFadeIn var(--duration-fast) ease both;
	}

	@keyframes adFadeIn {
		from { opacity: 0; }
		to { opacity: 1; }
	}

	.adrawer-container {
		display: flex;
		flex-direction: column;
		width: 90vw;
		height: 100%;
		max-width: 1600px;
		animation: adSlideUp var(--duration-slow) var(--ease-out-expo) both;
	}

	@keyframes adSlideUp {
		from { opacity: 0; transform: translateY(16px); }
		to { opacity: 1; transform: translateY(0); }
	}

	.adrawer-document {
		display: flex;
		flex-direction: column;
		min-width: 0;
		background: var(--color-surface);
		overflow: hidden;
		flex-shrink: 0;
	}

	.adrawer-topbar {
		display: flex;
		align-items: center;
		padding: var(--space-3) var(--space-6);
		border-bottom: 1px solid var(--color-border);
		background: var(--color-surface);
		flex-shrink: 0;
		gap: var(--space-4);
	}

	.adrawer-topbar-left {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		min-width: 0;
		flex: 1;
	}

	.adrawer-topbar-center {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		flex-shrink: 0;
	}

	.adrawer-close-btn {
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
		flex-shrink: 0;
		transition: color var(--duration-fast) ease, border-color var(--duration-fast) ease, background var(--duration-fast) ease;
	}

	.adrawer-close-btn:hover {
		color: var(--color-text);
		border-color: var(--color-border-strong);
		background: var(--color-surface-sunken);
	}

	.adrawer-close-btn:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 1px;
	}

	.adrawer-panels {
		display: flex;
		flex: 1;
		min-height: 0;
	}

	.adrawer-resize-handle {
		width: 5px;
		cursor: col-resize;
		background: var(--color-border);
		flex-shrink: 0;
		position: relative;
		transition: background var(--duration-fast) ease;
	}

	.adrawer-resize-handle:hover,
	.adrawer-resize-active {
		background: var(--color-accent);
	}

	.adrawer-resize-handle::after {
		content: '';
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		width: 3px;
		height: 24px;
		border-left: 1px dotted var(--color-text-tertiary);
		border-right: 1px dotted var(--color-text-tertiary);
		opacity: 0;
		transition: opacity var(--duration-fast) ease;
	}

	.adrawer-resize-handle:hover::after {
		opacity: 1;
	}

	.adrawer-type-badge {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 3px var(--space-2);
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		border: 1px solid;
		border-radius: var(--radius-xs);
		flex-shrink: 0;
	}

	.adrawer-title-input {
		font-family: var(--font-display);
		font-size: var(--text-md);
		font-weight: 600;
		letter-spacing: -0.01em;
		color: var(--color-text);
		background: transparent;
		border: 1px solid transparent;
		border-radius: var(--radius-xs);
		padding: 2px var(--space-2);
		min-width: 0;
		flex: 1;
		transition: border-color var(--duration-fast) ease, background var(--duration-fast) ease;
	}

	.adrawer-title-input:hover {
		background: var(--color-surface-sunken);
		border-color: var(--color-border);
	}

	.adrawer-title-input:focus {
		outline: none;
		border-color: var(--color-accent);
		background: var(--color-surface);
		box-shadow: 0 0 0 2px var(--color-accent-muted);
	}

	.adrawer-loading-text {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		color: var(--color-text-tertiary);
	}

	.adrawer-action-btn {
		display: inline-flex;
		align-items: center;
		gap: var(--space-1);
		height: 28px;
		padding: 0 var(--space-2);
		background: transparent;
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		cursor: pointer;
		color: var(--color-text-tertiary);
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		transition: all var(--duration-fast) ease;
	}

	.adrawer-action-btn:hover {
		color: var(--color-text);
		border-color: var(--color-border-strong);
		background: var(--color-surface-sunken);
	}

	.adrawer-action-save {
		background: var(--action-color);
		border-color: var(--action-color);
		color: oklch(0.97 0.005 250);
	}

	.adrawer-action-save:hover {
		opacity: 0.85;
		background: var(--action-color);
		color: oklch(0.97 0.005 250);
	}

	.adrawer-body-skeleton {
		flex: 1;
		padding: var(--space-8) var(--space-6);
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.skeleton-bar {
		height: 12px;
		border-radius: var(--radius-xs);
		background: var(--color-surface-sunken);
		animation: adShimmer 1.5s ease-in-out infinite;
	}

	.skeleton-bar.short {
		width: 40%;
	}

	@keyframes adShimmer {
		0%, 100% { opacity: 0.5; }
		50% { opacity: 1; }
	}

	.adrawer-body {
		flex: 1;
		overflow-y: auto;
		padding: var(--space-6);
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.adrawer-meta-row {
		display: flex;
		gap: var(--space-3);
		align-items: flex-end;
		flex-wrap: wrap;
	}

	.adrawer-meta-field {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		flex: 1;
		min-width: 200px;
	}

	.adrawer-meta-field-sm {
		flex: 0 0 auto;
		min-width: 140px;
	}

	.adrawer-label {
		font-family: var(--font-display);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--color-text-secondary);
	}

	.adrawer-input,
	.adrawer-select {
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--color-text);
		background: var(--color-surface);
		transition: border-color var(--duration-fast) ease, box-shadow var(--duration-fast) ease;
	}

	.adrawer-input:focus,
	.adrawer-select:focus {
		outline: none;
		border-color: var(--color-accent);
		box-shadow: 0 0 0 2px var(--color-accent-muted);
	}

	.adrawer-content-field {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		flex: 1;
		min-height: 0;
	}

	.adrawer-content-field-sm {
		flex: 0 0 auto;
	}

	.adrawer-textarea {
		padding: var(--space-3) var(--space-4);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		line-height: var(--leading-relaxed);
		color: var(--color-text);
		background: var(--color-surface);
		resize: none;
		flex: 1;
		min-height: 200px;
		transition: border-color var(--duration-fast) ease, box-shadow var(--duration-fast) ease;
	}

	.adrawer-content-field-sm .adrawer-textarea {
		min-height: 100px;
		flex: 0 0 auto;
	}

	.adrawer-textarea:focus {
		outline: none;
		border-color: var(--color-accent);
		box-shadow: 0 0 0 2px var(--color-accent-muted);
	}

	.adrawer-unsaved-bar {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-2) var(--space-6);
		border-top: 1px dashed var(--color-border);
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--color-text-tertiary);
		flex-shrink: 0;
	}

	.adrawer-unsaved-dot {
		width: 6px;
		height: 6px;
		border-radius: var(--radius-full);
		background: var(--color-warning);
		flex-shrink: 0;
	}

	.adrawer-bar-save {
		margin-left: auto;
		padding: 2px var(--space-3);
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: oklch(0.97 0.005 250);
		border: none;
		border-radius: var(--radius-xs);
		cursor: pointer;
		transition: opacity var(--duration-fast) ease;
	}

	.adrawer-bar-save:hover {
		opacity: 0.85;
	}

	.adrawer-bar-save:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.adrawer-assistant {
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 200px;
		height: 100%;
		background: var(--color-surface-raised);
		flex-shrink: 0;
		overflow: visible;
	}

	.adrawer-birds-bg {
		position: absolute;
		inset: 0;
		opacity: 0.12;
		pointer-events: none;
		z-index: 0;
	}

	.adrawer-assistant-title {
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

	.adrawer-assistant-modes {
		display: flex;
		gap: 2px;
	}

	.amode-btn {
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

	.amode-btn:hover,
	.amode-btn.active {
		color: var(--color-accent);
		border-color: var(--color-accent);
		background: var(--color-accent-muted);
	}

	.adrawer-assistant-messages {
		position: relative;
		z-index: 1;
		flex: 1;
		overflow-y: auto;
		padding: var(--space-3);
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.adrawer-assistant-empty {
		text-align: center;
		padding: var(--space-8) var(--space-4);
		color: var(--color-text-tertiary);
		font-size: var(--text-sm);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: var(--space-3);
	}

	.adrawer-assistant-empty-icon {
		width: 40px;
		height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
		background: var(--color-accent-muted);
		color: var(--color-accent);
		border-radius: var(--radius-md);
	}

	.adrawer-assistant-empty p {
		max-width: 200px;
		line-height: var(--leading-relaxed);
	}

	.adrawer-assistant-quick {
		display: flex;
		gap: var(--space-2);
		justify-content: center;
		margin-top: var(--space-2);
	}

	.aquick-btn {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: var(--space-1) var(--space-3);
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		cursor: pointer;
		color: var(--color-text-secondary);
		transition: all var(--duration-fast) ease;
	}

	.aquick-btn:hover {
		border-color: var(--color-accent);
		color: var(--color-accent);
	}

	.amsg {
		padding: var(--space-2) var(--space-3);
		border-radius: var(--radius-xs);
		font-size: var(--text-sm);
		line-height: var(--leading-relaxed);
	}

	.amsg.user {
		background: var(--color-accent-muted);
		border: 1px solid oklch(0.86 0.03 250);
	}

	.amsg.assistant {
		background: var(--color-surface);
		border: 1px solid var(--color-border);
	}

	.amsg-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 2px;
	}

	.amsg-role {
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--color-text-tertiary);
	}

	.amsg-apply {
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

	.amsg-apply:hover {
		background: var(--color-accent);
		color: var(--color-text-on-accent);
		border-color: var(--color-accent);
	}

	.amsg-filled-badge {
		font-family: var(--font-display);
		font-size: 8px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		padding: 1px 6px;
		background: oklch(0.92 0.05 155);
		color: oklch(0.45 0.12 155);
		border: 1px solid oklch(0.85 0.06 155);
		border-radius: var(--radius-xs);
	}

	.amsg p {
		color: var(--color-text);
		white-space: pre-wrap;
		word-break: break-word;
		margin: 0;
	}

	.atyping {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		color: var(--color-text-tertiary) !important;
		font-style: italic;
	}

	.atyping span:last-child {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		max-width: 100%;
	}

	.aspinner {
		width: 14px;
		height: 14px;
		border: 2px solid var(--color-border);
		border-top-color: var(--color-accent);
		border-radius: 50%;
		animation: aspin 0.6s linear infinite;
		flex-shrink: 0;
	}

	@keyframes aspin {
		to { transform: rotate(360deg); }
	}

	.amsg-md { color: var(--color-text); word-break: break-word; }
	.amsg-md :global(p) { margin: 0 0 var(--space-2) 0; }
	.amsg-md :global(p:last-child) { margin-bottom: 0; }
	.amsg-md :global(ul), .amsg-md :global(ol) { padding-left: var(--space-4); margin: var(--space-1) 0; }
	.amsg-md :global(li) { margin: 2px 0; }
	.amsg-md :global(code) { font-family: var(--font-mono); font-size: 0.85em; background: var(--color-surface-sunken); padding: 1px 4px; border-radius: var(--radius-xs); }
	.amsg-md :global(pre) { background: var(--color-surface-sunken); padding: var(--space-2) var(--space-3); border-radius: var(--radius-xs); overflow-x: auto; margin: var(--space-2) 0; }
	.amsg-md :global(pre code) { background: none; padding: 0; }
	.amsg-md :global(strong) { font-weight: 600; }
	.amsg-md :global(h1), .amsg-md :global(h2), .amsg-md :global(h3), .amsg-md :global(h4) { font-family: var(--font-display); font-weight: 600; margin: var(--space-3) 0 var(--space-1) 0; letter-spacing: 0.02em; }
	.amsg-md :global(h1) { font-size: var(--text-md); }
	.amsg-md :global(h2) { font-size: var(--text-base); }
	.amsg-md :global(h3) { font-size: var(--text-sm); }
	.amsg-md :global(blockquote) { border-left: 3px solid var(--color-border); padding-left: var(--space-3); margin: var(--space-2) 0; color: var(--color-text-secondary); }
	.amsg-md :global(a) { color: var(--color-accent); text-decoration: underline; }
	.amsg-md :global(hr) { border: none; border-top: 1px solid var(--color-border); margin: var(--space-3) 0; }
	.amsg-md :global(table) { border-collapse: collapse; width: 100%; margin: var(--space-2) 0; font-size: var(--text-sm); }
	.amsg-md :global(th), .amsg-md :global(td) { border: 1px solid var(--color-border); padding: var(--space-1) var(--space-2); text-align: left; }
	.amsg-md :global(th) { background: var(--color-surface-sunken); font-weight: 600; }

	.adrawer-assistant-input {
		position: relative;
		z-index: 1;
		display: flex;
		gap: var(--space-2);
		padding: var(--space-3);
		border-top: 1px solid var(--color-border);
		flex-shrink: 0;
	}

	.adrawer-assistant-input input {
		flex: 1;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-xs);
		font-family: var(--font-body);
		font-size: var(--text-sm);
		color: var(--color-text);
		background: var(--color-surface);
	}

	.adrawer-assistant-input input:focus {
		outline: none;
		border-color: var(--color-accent);
	}

	.asend-btn {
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

	.asend-btn:hover {
		background: var(--color-accent-dark);
	}

	.asend-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.aguide-options {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: var(--space-2);
	}

	.aguide-option {
		display: inline-flex;
		align-items: center;
		padding: 4px 12px;
		font-family: var(--font-body);
		font-size: var(--text-sm);
		font-weight: 500;
		background: var(--color-surface-raised);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-full);
		cursor: pointer;
		color: var(--color-text-secondary);
		transition: all var(--duration-fast) ease;
	}

	.aguide-option:hover:not(:disabled) {
		border-color: var(--color-accent);
		color: var(--color-accent);
		background: var(--color-accent-muted);
	}

	.aguide-option:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.aquick-btn-guide {
		border-color: var(--color-accent);
		color: var(--color-accent);
	}

	.aguide-generate {
		display: inline-flex;
		align-items: center;
		padding: var(--space-1) var(--space-3);
		font-family: var(--font-display);
		font-size: 9px;
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		background: var(--color-accent);
		color: var(--color-text-on-accent);
		border: none;
		border-radius: var(--radius-xs);
		cursor: pointer;
		white-space: nowrap;
		flex-shrink: 0;
		transition: opacity var(--duration-fast) ease;
	}

	.aguide-generate:hover {
		opacity: 0.85;
	}

	@media (max-width: 768px) {
		.adrawer-container {
			width: 100vw;
			max-width: 100vw;
		}
		.adrawer-panels {
			flex-direction: column;
		}
		.adrawer-document {
			width: 100% !important;
		}
		.adrawer-assistant {
			width: 100% !important;
			max-width: 100%;
			height: 40vh;
			min-width: 0;
		}
		.adrawer-resize-handle {
			display: none;
		}
		.adrawer-topbar {
			flex-wrap: wrap;
		}
	}
</style>
