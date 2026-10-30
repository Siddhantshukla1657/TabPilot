import {
  ChatCompletionRequest,
  ChatCompletionResponse,
  ConnectionTestResult,
  ProviderConfig,
  ProviderError,
} from '@/types/llm';

export interface ProviderAdapter {
  chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse>;
  listModels?(): Promise<string[]>;
  testConnection(): Promise<ConnectionTestResult>;
}

export abstract class BaseAdapter implements ProviderAdapter {
  constructor(protected readonly config: ProviderConfig) {}

  abstract chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse>;
  abstract testConnection(): Promise<ConnectionTestResult>;

  protected async fetchWithRetry(
    url: string,
    options: RequestInit,
    timeoutMs = 45000,
    maxRetries = 2
  ): Promise<Response> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetch(url, {
          ...options,
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (response.status === 429 || response.status === 503) {
          if (attempt < maxRetries) {
            const delay = Math.pow(2, attempt) * 1000 + Math.random() * 500;
            await new Promise((resolve) => setTimeout(resolve, delay));
            continue;
          }
        }
        return response;
      } catch (err: any) {
        clearTimeout(timer);
        lastError = err;
        if (err.name === 'AbortError') {
          throw new ProviderError(
            'TIMEOUT',
            `Request timed out after ${timeoutMs / 1000} seconds`,
            408,
            'Check your network connection or try a faster model.'
          );
        }
        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000;
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
      }
    }

    throw new ProviderError(
      'NETWORK_ERROR',
      `Network request failed: ${lastError instanceof Error ? lastError.message : String(lastError)}`,
      undefined,
      'Check your internet connection and verify the base URL is reachable.',
      lastError
    );
  }
}
