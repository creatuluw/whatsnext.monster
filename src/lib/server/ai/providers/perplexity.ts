import { BaseAIProvider } from '../provider';
import type { AICompletionRequest, AICompletionResponse } from '$lib/types';

export class PerplexityProvider extends BaseAIProvider {
	name = 'perplexity';
	model = 'sonar-pro';

	async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
		return this.retryWithBackoff(async () => {
			const response = await fetch('https://api.perplexity.ai/chat/completions', {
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
			const response = await fetch('https://api.perplexity.ai/chat/completions', {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Authorization: `Bearer ${this.apiKey}`
				},
				body: JSON.stringify({
					model: this.model,
					max_tokens: 1,
					messages: [{ role: 'user', content: 'test' }]
				})
			});
			return response.ok;
		} catch { return false; }
	}
}
