import type { AICompletionRequest, AICompletionResponse } from '$lib/types';

export interface AIProvider {
	complete(request: AICompletionRequest): Promise<AICompletionResponse>;
	streamComplete?(request: AICompletionRequest): ReadableStream<Uint8Array>;
	validateKey(): Promise<boolean>;
	name: string;
	model: string;
}

export abstract class BaseAIProvider implements AIProvider {
	abstract name: string;
	model: string = '';
	protected apiKey: string;
	protected maxRetries = 3;
	protected baseDelay = 1000;

	constructor(apiKey: string, model?: string) {
		this.apiKey = apiKey;
		if (model) this.model = model;
	}

	abstract complete(request: AICompletionRequest): Promise<AICompletionResponse>;
	abstract validateKey(): Promise<boolean>;

	protected async retryWithBackoff<T>(fn: () => Promise<T>): Promise<T> {
		let lastError: Error | null = null;
		for (let attempt = 0; attempt < this.maxRetries; attempt++) {
			try {
				return await fn();
			} catch (e: any) {
				lastError = e;
				const status = e?.status || e?.response?.status;
				if (status === 401 || status === 403) throw e;
				if (status === 429 || status >= 500) {
					const delay = this.baseDelay * Math.pow(2, attempt);
					await new Promise((r) => setTimeout(r, delay));
					continue;
				}
				throw e;
			}
		}
		throw lastError;
	}
}
