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

    const isReady = (p: ProviderConfig) =>
      p.enabled && (Boolean(p.apiKey && p.apiKey.trim().length > 0) || p.kind === 'ollama');

    const hasKey = (p: ProviderConfig) =>
      Boolean(p.apiKey && p.apiKey.trim().length > 0) || p.kind === 'ollama';

    const roleMapping = roleMappings.find((m) => m.role === role);
    let selectedProvider: ProviderConfig | undefined;
    let selectedModel: string | undefined;

    if (roleMapping) {
      const exact = providers.find((p) => p.id === roleMapping.providerId && isReady(p));
      if (exact) {
        selectedProvider = exact;
        selectedModel = roleMapping.model;
      } else {
        const withKey = providers.find((p) => p.id === roleMapping.providerId && hasKey(p));
        if (withKey) {
          selectedProvider = withKey;
          selectedModel = roleMapping.model;
        }
      }
    }

    if (!selectedProvider) {
      selectedProvider = providers.find(isReady);
      if (selectedProvider) {
        selectedModel = selectedProvider.defaultModel;
      }
    }

    if (!selectedProvider) {
      selectedProvider = providers.find(hasKey);
      if (selectedProvider) {
        selectedModel = selectedProvider.defaultModel;
      }
    }

    if (!selectedProvider) {
      throw new ProviderError(
        'INVALID_KEY',
        'No AI provider is configured. Please open TabPilot Settings (gear icon in the top right) and enter an API key for your chosen provider.',
        400,
        'Open Settings -> Providers, enter your API key, and make sure the provider is enabled.'
      );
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
      if (provider && !model) {
        const roleMappings = await getRoleMappings();
        const mapping = roleMappings.find((m) => m.providerId === provider?.id);
        model = mapping?.model || provider.defaultModel;
      }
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

    if (provider.apiKey) {
      provider = {
        ...provider,
        apiKey: provider.apiKey.trim().replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, ''),
      };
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

