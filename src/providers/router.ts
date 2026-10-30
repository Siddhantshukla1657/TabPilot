import { getRoleMappings, getStoredProviders } from '@/storage/local';
import {
  ChatCompletionRequest,
  ChatCompletionResponse,
  ConnectionTestResult,
  ModelRole,
  ProviderConfig,
  ProviderError,
} from '@/types/llm';
import { createProviderAdapter } from './factory';

export class ModelRouter {
  static async getProviderForRole(role: ModelRole = 'planner'): Promise<{
    provider: ProviderConfig;
    model: string;
  }> {
    const providers = await getStoredProviders();
    const roleMappings = await getRoleMappings();

    const roleMapping = roleMappings.find((m) => m.role === role);
    let selectedProvider: ProviderConfig | undefined;
    let selectedModel: string | undefined;

    if (roleMapping) {
      selectedProvider = providers.find((p) => p.id === roleMapping.providerId && p.enabled);
      selectedModel = roleMapping.model;
    }

    if (!selectedProvider) {
      // Fallback: first enabled provider
      selectedProvider = providers.find((p) => p.enabled);
    }

    if (!selectedProvider) {
      // Fallback: Ollama or OpenAI even if not explicitly toggled
      selectedProvider = providers.find((p) => p.id === 'ollama') || providers[0];
    }

    return {
      provider: selectedProvider,
      model: selectedModel || selectedProvider.defaultModel,
    };
  }

  static async chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    const providers = await getStoredProviders();
    let provider: ProviderConfig | undefined;
    let model = request.model;

    if (request.providerId) {
      provider = providers.find((p) => p.id === request.providerId);
    }

    if (!provider) {
      const resolved = await this.getProviderForRole(request.role || 'planner');
      provider = resolved.provider;
      if (!model) model = resolved.model;
    }

    if (!provider) {
      throw new ProviderError(
        'INVALID_KEY',
        'No active LLM provider configured. Please open TabPilot settings and configure a provider.',
        400,
        'Open options page and set up your API key.'
      );
    }

    const adapter = createProviderAdapter(provider);
    return adapter.chat({
      ...request,
      model,
    });
  }

  static async testProvider(providerId: string): Promise<ConnectionTestResult> {
    const providers = await getStoredProviders();
    const provider = providers.find((p) => p.id === providerId);
    if (!provider) {
      return {
        ok: false,
        message: `Provider "${providerId}" was not found in settings.`,
      };
    }
    const adapter = createProviderAdapter(provider);
    return adapter.testConnection();
  }
}

