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
	const { eq, and } = await import('drizzle-orm');

	let config;
	if (projectId) {
		config = db.select().from(aiProviderConfig)
			.where(and(eq(aiProviderConfig.projectId, projectId), eq(aiProviderConfig.role, role)))
			.get();
	}

	if (!config) {
		config = db.select().from(aiProviderConfig)
			.where(and(eq(aiProviderConfig.projectId, null), eq(aiProviderConfig.role, role)))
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

export async function completeWithFallback(
	projectId: number | null,
	prompt: string,
	maxTokens?: number
): Promise<string> {
	const mainProvider = await getProviderForProject(projectId, 'main');
	if (mainProvider) {
		try {
			const result = await mainProvider.complete({ prompt, maxTokens });
			return result.text;
		} catch {}
	}

	const fallbackProvider = await getProviderForProject(projectId, 'fallback');
	if (fallbackProvider) {
		try {
			const result = await fallbackProvider.complete({ prompt, maxTokens });
			return result.text;
		} catch {}
	}

	const opencodeProvider = await tryOpenCode();
	if (opencodeProvider) {
		const result = await opencodeProvider.complete({ prompt, maxTokens });
		return result.text;
	}

	throw new Error(
		'No AI provider configured. Configure one in Settings, or start OpenCode with: opencode serve'
	);
}
