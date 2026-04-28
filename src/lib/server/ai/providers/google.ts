import { BaseAIProvider } from '../provider';
import type { AICompletionRequest, AICompletionResponse } from '$lib/types';

export class GoogleProvider extends BaseAIProvider {
	name = 'google';
	model = 'gemini-2.5-pro';

	constructor(apiKey: string, model?: string) {
		super(apiKey, model);
	}

	async complete(request: AICompletionRequest): Promise<AICompletionResponse> {
		return this.retryWithBackoff(async () => {
			const url = `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`;
			const response = await fetch(url, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					contents: [{ parts: [{ text: request.prompt }] }],
					generationConfig: { maxOutputTokens: request.maxTokens || 4096 }
				})
			});
			if (!response.ok) throw { status: response.status, message: await response.text() };
			const data = await response.json();
			return {
				text: data.candidates?.[0]?.content?.parts?.[0]?.text || '',
				tokensUsed: data.usageMetadata?.totalTokenCount,
				provider: this.name,
				model: this.model
			};
		});
	}

	async validateKey(): Promise<boolean> {
		try {
			const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${this.apiKey}`;
			const response = await fetch(url);
			return response.ok;
		} catch { return false; }
	}
}
