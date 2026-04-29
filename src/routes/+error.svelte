<script lang="ts">
	import { page } from '$app/stores';
	import { Home, ArrowLeft, RefreshCw, Mail } from 'lucide-svelte';

	let status = $derived($page.status);
	let error = $derived($page.error);

	const errorConfigs: Record<number, { title: string; message: string; icon: string; theme: string }> = {
		404: {
			title: 'Lost in the Void',
			message: "The page you're looking for has wandered off into the digital abyss. It might have moved, been renamed, or never existed at all.",
			icon: '404',
			theme: 'void'
		},
		403: {
			title: 'Access Denied',
			message: "This area is sealed off. You don't have the clearance to enter — but you can always head back to safer ground.",
			icon: '403',
			theme: 'danger'
		},
		500: {
			title: 'Internal Turmoil',
			message: 'Something broke on our end. Our servers are currently wrestling with an unexpected problem. This is usually temporary.',
			icon: '500',
			theme: 'warning'
		},
		502: {
			title: 'Gateway Glitch',
			message: 'The bridge between services is down. Our systems are having trouble talking to each other. We should be back shortly.',
			icon: '502',
			theme: 'warning'
		},
		503: {
			title: 'Maintenance Mode',
			message: "We're doing some behind-the-scenes work to make things better. This should be resolved soon — check back in a few.",
			icon: '503',
			theme: 'neutral'
		}
	};

	let config = $derived(errorConfigs[status] || {
		title: 'Something Went Wrong',
		message: 'An unexpected error occurred. Please try again or return home.',
		icon: 'error',
		theme: 'neutral'
	});

	function reload() {
		window.location.reload();
	}
</script>

<div class="error-page" data-theme={config.theme}>
	<div class="error-container">
		<div class="error-visual">
			<span class="error-code">{status}</span>
			<div class="visual-accent"></div>
		</div>

		<div class="error-content entrance entrance-d1">
			<h1 class="error-title">{config.title}</h1>
			<p class="error-message">{config.message}</p>

			<div class="error-actions">
				<a href="/" class="btn-action primary">
					<Home size={18} />
					<span>Go Home</span>
				</a>
				<button onclick={reload} class="btn-action secondary">
					<RefreshCw size={18} />
					<span>Retry</span>
				</button>
				<a href="mailto:support@whatsnext.monster" class="btn-action tertiary">
					<Mail size={18} />
					<span>Contact</span>
				</a>
			</div>

			<button onclick={() => history.back()} class="back-link">
				<ArrowLeft size={16} />
				<span>Go back where you came from</span>
			</button>
		</div>

		<div class="error-pattern"></div>
	</div>
</div>

<style>
	.error-page {
		min-height: calc(100vh - 140px);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-8) var(--gutter);
		position: relative;
		overflow: hidden;
	}

	.error-container {
		max-width: 680px;
		width: 100%;
		text-align: center;
		position: relative;
		z-index: 1;
	}

	.error-visual {
		position: relative;
		margin-bottom: var(--space-8);
	}

	.error-code {
		font-family: var(--font-display);
		font-size: clamp(6rem, 15vw, 12rem);
		font-weight: 700;
		line-height: 1;
		letter-spacing: -0.04em;
		background: linear-gradient(135deg, var(--color-text) 0%, var(--color-text-tertiary) 100%);
		-webkit-background-clip: text;
		-webkit-text-fill-color: transparent;
		background-clip: text;
		display: block;
		position: relative;
		z-index: 1;
	}

	.visual-accent {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		width: 200px;
		height: 200px;
		border-radius: 50%;
		opacity: 0.15;
		z-index: 0;
	}

	.error-page[data-theme="void"] .visual-accent {
		background: var(--color-text);
	}

	.error-page[data-theme="danger"] .visual-accent {
		background: var(--color-danger);
	}

	.error-page[data-theme="warning"] .visual-accent {
		background: var(--color-warning);
	}

	.error-page[data-theme="neutral"] .visual-accent {
		background: var(--color-text-secondary);
	}

	.error-content {
		position: relative;
		z-index: 1;
	}

	.error-title {
		font-family: var(--font-display);
		font-size: var(--text-xl);
		font-weight: 600;
		color: var(--color-text);
		margin-bottom: var(--space-4);
		letter-spacing: -0.02em;
		line-height: var(--leading-tight);
	}

	.error-message {
		font-size: var(--text-base);
		color: var(--color-text-secondary);
		line-height: var(--leading-relaxed);
		margin-bottom: var(--space-8);
		max-width: 480px;
		margin-left: auto;
		margin-right: auto;
	}

	.error-actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
		justify-content: center;
		margin-bottom: var(--space-8);
	}

	.btn-action {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-6);
		border-radius: var(--radius-full);
		font-family: var(--font-display);
		font-size: var(--text-sm);
		font-weight: 500;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		transition: all var(--duration-base) var(--ease-out-expo);
		cursor: pointer;
		border: none;
		text-decoration: none;
	}

	.btn-action.primary {
		background: var(--color-text);
		color: var(--color-surface);
	}

	.btn-action.primary:hover {
		background: var(--color-text-secondary);
		transform: translateY(-2px);
	}

	.btn-action.secondary {
		background: transparent;
		color: var(--color-text);
		border: 1px solid var(--color-border-strong);
	}

	.btn-action.secondary:hover {
		border-color: var(--color-text);
		transform: translateY(-2px);
	}

	.btn-action.tertiary {
		background: transparent;
		color: var(--color-text-tertiary);
	}

	.btn-action.tertiary:hover {
		color: var(--color-text);
	}

	.back-link {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		color: var(--color-text-tertiary);
		font-size: var(--text-sm);
		transition: color var(--duration-fast) ease;
		cursor: pointer;
		background: none;
		border: none;
		font-family: inherit;
	}

	.back-link:hover {
		color: var(--color-text);
	}

	.error-pattern {
		position: absolute;
		inset: 0;
		pointer-events: none;
		opacity: 0.4;
		background-image:
			radial-gradient(circle at 20% 30%, var(--color-accent-muted) 0%, transparent 50%),
			radial-gradient(circle at 80% 70%, var(--color-grid) 0%, transparent 40%);
	}

	.error-page[data-theme="void"] .error-pattern {
		background-image:
			radial-gradient(circle at 30% 20%, oklch(0.9 0.01 250) 0%, transparent 40%),
			radial-gradient(circle at 70% 80%, oklch(0.85 0.02 250) 0%, transparent 35%);
	}

	.error-page[data-theme="danger"] .error-pattern {
		background-image:
			radial-gradient(circle at 30% 20%, oklch(0.95 0.08 22 / 0.15) 0%, transparent 40%),
			radial-gradient(circle at 70% 80%, oklch(0.9 0.1 22 / 0.1) 0%, transparent 35%);
	}

	@media (max-width: 640px) {
		.error-actions {
			flex-direction: column;
			align-items: stretch;
		}

		.btn-action {
			justify-content: center;
		}
	}
</style>