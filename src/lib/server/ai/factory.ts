import type { AIProvider } from './provider';
import type { AIProviderRole } from '$lib/types';
import { AnthropicProvider } from './providers/anthropic';
import { OpenAIProvider } from './providers/openai';
import { GoogleProvider } from './providers/google';
import { PerplexityProvider } from './providers/perplexity';
import {
	XAIProvider,
	OpenRouterProvider,
	MistralProvider,
	GroqProvider,
	OllamaProvider
} from './providers/others';
import { OpenCodeProvider } from './providers/opencode';

const PROVIDERS: Record<string, new (apiKey: string, model?: string) => AIProvider> = {
	anthropic: AnthropicProvider,
	openai: OpenAIProvider,
	google: GoogleProvider,
	perplexity: PerplexityProvider,
	xai: XAIProvider,
	openrouter: OpenRouterProvider,
	mistral: MistralProvider,
	groq: GroqProvider,
	ollama: OllamaProvider,
	opencode: OpenCodeProvider
};

export function createProvider(providerName: string, apiKey?: string, model?: string): AIProvider {
	const ProviderClass = PROVIDERS[providerName.toLowerCase()];
	if (!ProviderClass) {
		throw new Error(`Unknown AI provider: ${providerName}`);
	}
	return new ProviderClass(apiKey || '', model);
}

export function getAvailableProviders(): string[] {
	return Object.keys(PROVIDERS);
}

export async function getProviderForProject(
	projectId: number | null,
	role: AIProviderRole = 'main'
): Promise<AIProvider | null> {
	const { db } = await import('../db');
	const { aiProviderConfig } = await import('../db/schema');
	const { eq, and, sql } = await import('drizzle-orm');

	let config;
	if (projectId) {
		config = db.select().from(aiProviderConfig)
			.where(and(eq(aiProviderConfig.projectId, projectId), eq(aiProviderConfig.role, role)))
			.get();
	}

	if (!config) {
		config = db.select().from(aiProviderConfig)
			.where(and(sql`${aiProviderConfig.projectId} IS NULL`, eq(aiProviderConfig.role, role)))
			.get();
	}

	if (!config) return null;

	return createProvider(config.provider, config.apiKey, config.model);
}

async function tryOpenCode(): Promise<AIProvider | null> {
	try {
		const provider = new OpenCodeProvider();
		const valid = await provider.validateKey();
		return valid ? provider : null;
	} catch {
		return null;
	}
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
	return new Promise<T>((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)), ms);
		promise.then(
			(v) => { clearTimeout(timer); resolve(v); },
			(e) => { clearTimeout(timer); reject(e); }
		);
	});
}

export async function completeWithFallback(
	projectId: number | null,
	prompt: string,
	maxTokens?: number
): Promise<string> {
	const providerTimeout = 45000;

	const mainProvider = await getProviderForProject(projectId, 'main');
	if (mainProvider) {
		try {
			const result = await withTimeout(
				mainProvider.complete({ prompt, maxTokens }),
				providerTimeout,
				'Main AI provider'
			);
			return result.text;
		} catch (e: any) {
			console.warn(`[ai] Main provider failed: ${e.message}`);
		}
	}

	const fallbackProvider = await getProviderForProject(projectId, 'fallback');
	if (fallbackProvider) {
		try {
			const result = await withTimeout(
				fallbackProvider.complete({ prompt, maxTokens }),
				providerTimeout,
				'Fallback AI provider'
			);
			return result.text;
		} catch (e: any) {
			console.warn(`[ai] Fallback provider failed: ${e.message}`);
		}
	}

	const opencodeProvider = await tryOpenCode();
	if (opencodeProvider) {
		try {
			const result = await withTimeout(
				opencodeProvider.complete({ prompt, maxTokens }),
				providerTimeout,
				'OpenCode'
			);
			return result.text;
		} catch (e: any) {
			console.warn(`[ai] OpenCode provider failed: ${e.message}`);
		}
	}

	throw new Error(
		'No AI provider configured. Configure one in Settings, or start OpenCode with: opencode serve'
	);
}

export async function streamWithFallback(
	projectId: number | null,
	prompt: string,
	maxTokens?: number
): Promise<ReadableStream<Uint8Array>> {
	const encoder = new TextEncoder();

	const fullText = await completeWithFallback(projectId, prompt, maxTokens);
	return new ReadableStream({
		async start(controller) {
			const chunkSize = 3;
			for (let i = 0; i < fullText.length; i += chunkSize) {
				controller.enqueue(encoder.encode(fullText.slice(i, i + chunkSize)));
				await new Promise((r) => setTimeout(r, 6));
			}
			controller.close();
		},
	});
}

export async function streamWithRealFallback(
	projectId: number | null,
	prompt: string,
	maxTokens?: number
): Promise<ReadableStream<Uint8Array>> {
	const opencodeProvider = await tryOpenCode();
	if (opencodeProvider?.streamComplete) {
		console.log(`[ai] Using OpenCode real-time streaming`);
		return opencodeProvider.streamComplete({ prompt, maxTokens });
	}

	const mainProvider = await getProviderForProject(projectId, 'main');
	if (mainProvider?.streamComplete) {
		console.log(`[ai] Using main provider real-time streaming`);
		return mainProvider.streamComplete({ prompt, maxTokens });
	}

	console.log(`[ai] No real streaming available, falling back to completeWithFallback`);
	const encoder = new TextEncoder();

	const fullText = await completeWithFallback(projectId, prompt, maxTokens);
	return new ReadableStream({
		async start(controller) {
			const chunkSize = 8;
			for (let i = 0; i < fullText.length; i += chunkSize) {
				controller.enqueue(encoder.encode(fullText.slice(i, i + chunkSize)));
				await new Promise((r) => setTimeout(r, 4));
			}
			controller.close();
		},
	});
}
