import { BaseAIProvider } from '../provider';
import type { AICompletionRequest, AICompletionResponse } from '$lib/types';

export class AnthropicProvider extends BaseAIProvider {
	name = 'anthropic';
	model = 'claude-sonnet-4-20250514';

	constructor(apiKey: string, model?: string) {
		super(apiKey, model);
	}

	async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
		return this.retryWithBackoff(async () => {
			const response = await fetch('https://api.anthropic.com/v1/messages', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'x-api-key': this.apiKey,
					'anthropic-version': '2023-06-01'
				},
				body: JSON.stringify({
					model: this.model,
					max_tokens: request.maxTokens || 4096,
					messages: [{ role: 'user', content: request.prompt }]
				})
			});
			if (!response.ok) {
				const err = await response.text();
				throw { status: response.status, message: err };
			}
			const data = await response.json();
			return {
				text: data.content?.[0]?.text || '',
				tokensUsed: data.usage?.output_tokens,
				provider: this.name,
				model: this.model
			};
		});
	}

	async validateKey(): Promise<boolean> {
		try {
			const response = await fetch('https://api.anthropic.com/v1/messages', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					'x-api-key': this.apiKey,
					'anthropic-version': '2023-06-01'
				},
				body: JSON.stringify({
					model: this.model,
					max_tokens: 1,
					messages: [{ role: 'user', content: 'test' }]
				})
			});
			return response.ok || response.status === 400;
		} catch {
			return false;
		}
	}
}
