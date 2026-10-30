import { ProviderConfig } from '@/types/llm';
import { AnthropicAdapter } from './anthropic';
import { ProviderAdapter } from './base';
import { GeminiAdapter } from './gemini';
import { OpenAICompatAdapter } from './openai-compat';

export function createProviderAdapter(config: ProviderConfig): ProviderAdapter {
  switch (config.kind) {
    case 'claude':
      return new AnthropicAdapter(config);
    case 'gemini':
      return new GeminiAdapter(config);
    case 'openai':
    case 'openrouter':
    case 'nvidia':
    case 'ollama':
    default:
      return new OpenAICompatAdapter(config);
  }
}

