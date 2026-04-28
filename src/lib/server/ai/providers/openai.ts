import { BaseAIProvider } from '../provider';
import type { AICompletionRequest, AICompletionResponse } from '$lib/types';

export class OpenAIProvider extends BaseAIProvider {
	name = 'openai';
	model = 'gpt-4o';

	constructor(apiKey: string, model?: string) {
		super(apiKey, model);
	}

	async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
		return this.retryWithBackoff(async () => {
			const response = await fetch('https://api.openai.com/v1/chat/completions', {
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
			if (!response.ok) {
				const err = await response.text();
				throw { status: response.status, message: err };
			}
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
			const response = await fetch('https://api.openai.com/v1/models', {
				headers: { Authorization: `Bearer ${this.apiKey}` }
			});
			return response.ok;
		} catch { return false; }
	}
}
