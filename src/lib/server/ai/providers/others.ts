import { BaseAIProvider } from '../provider';
import type { AICompletionRequest, AICompletionResponse } from '$lib/types';

export class XAIProvider extends BaseAIProvider {
	name = 'xai';
	model = 'grok-3';

	async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
		return this.retryWithBackoff(async () => {
			const response = await fetch('https://api.x.ai/v1/chat/completions', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${this.apiKey}`
				},
				body: JSON.stringify({
					model: this.model,
					max_tokens: request.maxTokens || 4096,
					messages: [{ role: 'user', content: request.prompt }]
				})
			});
			if (!response.ok) throw { status: response.status, message: await response.text() };
			const data = await response.json();
			return {
				text: data.choices?.[0]?.message?.content || '',
				tokensUsed: data.usage?.total_tokens,
				provider: this.name,
				model: this.model
			};
		});
	}

	async validateKey(): Promise<boolean> {
		try {
			const r = await fetch('https://api.x.ai/v1/models', {
				headers: { Authorization: `Bearer ${this.apiKey}` }
			});
			return r.ok;
		} catch { return false; }
	}
}

export class OpenRouterProvider extends BaseAIProvider {
	name = 'openrouter';
	model = 'anthropic/claude-sonnet-4';

	async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
		return this.retryWithBackoff(async () => {
			const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${this.apiKey}`
				},
				body: JSON.stringify({
					model: this.model,
					max_tokens: request.maxTokens || 4096,
					messages: [{ role: 'user', content: request.prompt }]
				})
			});
			if (!response.ok) throw { status: response.status, message: await response.text() };
			const data = await response.json();
			return {
				text: data.choices?.[0]?.message?.content || '',
				tokensUsed: data.usage?.total_tokens,
				provider: this.name,
				model: this.model
			};
		});
	}

	async validateKey(): Promise<boolean> {
		try {
			const r = await fetch('https://openrouter.ai/api/v1/models', {
				headers: { Authorization: `Bearer ${this.apiKey}` }
			});
			return r.ok;
		} catch { return false; }
	}
}

export class MistralProvider extends BaseAIProvider {
	name = 'mistral';
	model = 'mistral-large-latest';

	async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
		return this.retryWithBackoff(async () => {
			const response = await fetch('https://api.mistral.ai/v1/chat/completions', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${this.apiKey}`
				},
				body: JSON.stringify({
					model: this.model,
					max_tokens: request.maxTokens || 4096,
					messages: [{ role: 'user', content: request.prompt }]
				})
			});
			if (!response.ok) throw { status: response.status, message: await response.text() };
			const data = await response.json();
			return {
				text: data.choices?.[0]?.message?.content || '',
				tokensUsed: data.usage?.total_tokens,
				provider: this.name,
				model: this.model
			};
		});
	}

	async validateKey(): Promise<boolean> {
		try {
			const r = await fetch('https://api.mistral.ai/v1/models', {
				headers: { Authorization: `Bearer ${this.apiKey}` }
			});
			return r.ok;
		} catch { return false; }
	}
}

export class GroqProvider extends BaseAIProvider {
	name = 'groq';
	model = 'llama-3.3-70b-versatile';

	async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
		return this.retryWithBackoff(async () => {
			const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${this.apiKey}`
				},
				body: JSON.stringify({
					model: this.model,
					max_tokens: request.maxTokens || 4096,
					messages: [{ role: 'user', content: request.prompt }]
				})
			});
			if (!response.ok) throw { status: response.status, message: await response.text() };
			const data = await response.json();
			return {
				text: data.choices?.[0]?.message?.content || '',
				tokensUsed: data.usage?.total_tokens,
				provider: this.name,
				model: this.model
			};
		});
	}

	async validateKey(): Promise<boolean> {
		try {
			const r = await fetch('https://api.groq.com/openai/v1/models', {
				headers: { Authorization: `Bearer ${this.apiKey}` }
			});
			return r.ok;
		} catch { return false; }
	}
}

export class AzureOpenAIProvider extends BaseAIProvider {
	name = 'azure-openai';
	model = 'gpt-4o';
	private endpoint: string;

	constructor(apiKey: string, model?: string, endpoint?: string) {
		super(apiKey, model);
		this.endpoint = endpoint || '';
	}

	async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
		return this.retryWithBackoff(async () => {
			const url = `${this.endpoint}/openai/deployments/${this.model}/chat/completions?api-version=2024-02-15-preview`;
			const response = await fetch(url, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'api-key': this.apiKey
				},
				body: JSON.stringify({
					max_tokens: request.maxTokens || 4096,
					messages: [{ role: 'user', content: request.prompt }]
				})
			});
			if (!response.ok) throw { status: response.status, message: await response.text() };
			const data = await response.json();
			return {
				text: data.choices?.[0]?.message?.content || '',
				tokensUsed: data.usage?.total_tokens,
				provider: this.name,
				model: this.model
			};
		});
	}

	async validateKey(): Promise<boolean> {
		if (!this.endpoint) return false;
		try {
			const r = await fetch(`${this.endpoint}/openai/models?api-version=2024-02-15-preview`, {
				headers: { 'api-key': this.apiKey }
			});
			return r.ok;
		} catch { return false; }
	}
}

export class OllamaProvider extends BaseAIProvider {
	name = 'ollama';
	model = 'llama3.1';

	async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
		const response = await fetch('http://localhost:11434/api/generate', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				model: this.model,
				prompt: request.prompt,
				stream: false
			})
		});
		if (!response.ok) throw { status: response.status, message: await response.text() };
		const data = await response.json();
		return {
			text: data.response || '',
			provider: this.name,
			model: this.model
		};
	}

	async validateKey(): Promise<boolean> {
		try {
			const r = await fetch('http://localhost:11434/api/tags');
			return r.ok;
		} catch { return false; }
	}
}
