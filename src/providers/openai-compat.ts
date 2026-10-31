import {
  ChatCompletionRequest,
  ChatCompletionResponse,
  ConnectionTestResult,
  ProviderConfig,
  ProviderError,
  ToolCall,
} from '@/types/llm';
import { BaseAdapter } from './base';

export class OpenAICompatAdapter extends BaseAdapter {
  constructor(config: ProviderConfig) {
    super(config);
  }

  private getCleanKey(): string {
    const raw = this.config.apiKey || '';
    return raw.trim().replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '');
  }

  private getHeaders(): Record<string, string> {
    const cleanKey = this.getCleanKey();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...this.config.customHeaders,
    };
    if (cleanKey) {
      headers['Authorization'] = `Bearer ${cleanKey}`;
    }
    return headers;
  }

  private cleanBaseUrl(): string {
    return this.config.baseUrl.replace(/\/+$/, '');
  }

  async listModels(): Promise<string[]> {
    const base = this.cleanBaseUrl();
    const headers = this.getHeaders();

    // If Ollama, try /api/tags first (Ollama's native endpoint)
    if (this.config.kind === 'ollama') {
      const hostUrl = base.replace(/\/v1$/, '');
      try {
        const res = await this.fetchWithRetry(`${hostUrl}/api/tags`, {
          method: 'GET',
          headers,
        });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.models)) {
            const names = data.models.map((m: any) => m.name).filter(Boolean);
            if (names.length > 0) return names;
          }
        }
      } catch {
        // Fall through to /models
      }
    }

    // Standard OpenAI models endpoint (/v1/models)
    try {
      const res = await this.fetchWithRetry(`${base}/models`, {
        method: 'GET',
        headers,
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.data)) {
          return data.data.map((m: any) => m.id || m.name).filter(Boolean);
        }
      }
    } catch (err) {
      if (this.config.kind === 'ollama') {
        this.handleFetchError(err);
      }
    }

    return [];
  }

  async testConnection(): Promise<ConnectionTestResult> {
    try {
      const models = await this.listModels();
      if (models.length > 0) {
        return {
          ok: true,
          message: `Connected successfully! Found ${models.length} available models.`,
          modelsCount: models.length,
          availableModels: models,
        };
      }

      // If list models returns empty or unsupported, perform a light ping
      const res = await this.chat({
        messages: [{ role: 'user', content: 'Reply with "OK"' }],
        maxTokens: 5,
      });

      return {
        ok: true,
        message: `Connected successfully! Model replied: "${res.text.trim()}".`,
        modelsCount: 1,
        availableModels: [this.config.defaultModel],
      };
    } catch (err: any) {
      const providerError = this.normalizeError(err);
      return {
        ok: false,
        message: providerError.message,
        error: providerError,
      };
    }
  }

  async chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    const cleanKey = this.getCleanKey();
    if (this.config.kind !== 'ollama' && !cleanKey) {
      throw new ProviderError(
        'INVALID_KEY',
        `No API key configured for ${this.config.name}. Please paste your ${this.config.name} API key in the top box and click Save.`,
        401,
        `Enter your API key for ${this.config.name}.`
      );
    }

    const base = this.cleanBaseUrl();
    const model = request.model || this.config.defaultModel;

    const formattedMessages = request.messages.map((msg) => {
      if (typeof msg.content === 'string') {
        const item: any = { role: msg.role, content: msg.content };
        if (msg.toolCalls && msg.toolCalls.length > 0) {
          item.tool_calls = msg.toolCalls.map((tc) => ({
            id: tc.id,
            type: 'function',
            function: {
              name: tc.name,
              arguments: JSON.stringify(tc.arguments),
            },
          }));
        }
        if (msg.toolCallId) {
          item.tool_call_id = msg.toolCallId;
        }
        return item;
      }

      // Multipart content (text + images)
      const contentParts = msg.content.map((part) => {
        if (part.type === 'text') {
          return { type: 'text', text: part.text };
        }
        return {
          type: 'image_url',
          image_url: {
            url: `data:${part.mimeType};base64,${part.dataBase64}`,
          },
        };
      });

      return {
        role: msg.role,
        content: contentParts,
      };
    });

    const body: Record<string, unknown> = {
      model,
      messages: formattedMessages,
      temperature: request.temperature ?? 0.2,
    };

    if (request.maxTokens) {
      body.max_tokens = request.maxTokens;
    }

    if (request.tools && request.tools.length > 0) {
      body.tools = request.tools.map((t) => ({
        type: 'function',
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        },
      }));
    }

    try {
      const res = await this.fetchWithRetry(`${base}/chat/completions`, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        let errData: any;
        try {
          errData = await res.json();
        } catch {
          errData = { error: { message: await res.text() } };
        }
        throw this.createErrorFromStatus(res.status, errData);
      }

      const data = await res.json();
      const choice = data.choices?.[0];
      const message = choice?.message;

      const toolCalls: ToolCall[] = [];
      if (message?.tool_calls && Array.isArray(message.tool_calls)) {
        for (const tc of message.tool_calls) {
          let args: Record<string, unknown> = {};
          try {
            args = typeof tc.function?.arguments === 'string'
              ? JSON.parse(tc.function.arguments)
              : tc.function?.arguments || {};
          } catch {
            args = {};
          }
          toolCalls.push({
            id: tc.id || `call_${Math.random().toString(36).slice(2, 9)}`,
            name: tc.function?.name || '',
            arguments: args,
          });
        }
      }

      return {
        text: message?.content || '',
        toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
        usage: data.usage
          ? {
              promptTokens: data.usage.prompt_tokens || 0,
              completionTokens: data.usage.completion_tokens || 0,
              totalTokens: data.usage.total_tokens || 0,
            }
          : undefined,
        model: data.model || model,
      };
    } catch (err) {
      throw this.normalizeError(err);
    }
  }

  private createErrorFromStatus(status: number, errData: any): ProviderError {
    const rawMessage =
      errData?.error?.message ||
      errData?.detail ||
      errData?.message ||
      (typeof errData === 'string' ? errData : JSON.stringify(errData));

    if (this.config.kind === 'ollama' && (status === 403 || status === 0)) {
      return new ProviderError(
        'ORIGIN_REJECTED',
        'Ollama rejected the browser connection (CORS origin forbidden).',
        status,
        'Ollama requires cross-origin permissions for browser extensions. Run: [System.Environment]::SetEnvironmentVariable("OLLAMA_ORIGINS", "*", "User") and restart Ollama from the Windows system tray.'
      );
    }
    if (status === 401 || status === 403) {
      return new ProviderError(
        'INVALID_KEY',
        `Authentication failed: ${rawMessage}`,
        401,
        'Please verify that your API key is correct in TabPilot settings, active, and has sufficient credits or endpoint entitlements.'
      );
    }
    if (status === 404 || status === 410) {
      return new ProviderError(
        'MODEL_NOT_FOUND',
        `Model not found: ${rawMessage}`,
        404,
        'Verify that the requested model name is available on this provider account.'
      );
    }
    if (status === 429) {
      return new ProviderError(
        'RATE_LIMITED',
        `Rate limit reached: ${rawMessage}`,
        429,
        'Wait a moment or check your account usage quota.'
      );
    }
    return new ProviderError(
      'UNKNOWN_ERROR',
      `Provider returned error (${status}): ${rawMessage}`,
      status
    );
  }

  private normalizeError(err: unknown): ProviderError {
    const msg = err instanceof Error ? err.message : String(err);
    const originalMsg = (err instanceof ProviderError && err.originalError instanceof Error)
      ? err.originalError.message
      : '';
    const combined = `${msg} ${originalMsg}`;

    if (
      this.config.kind === 'ollama' &&
      (combined.includes('Failed to fetch') ||
        combined.includes('NetworkError') ||
        combined.includes('Network request failed') ||
        combined.includes('CORS') ||
        combined.includes('origin'))
    ) {
      return new ProviderError(
        'ORIGIN_REJECTED',
        `Ollama connection failed: Extension origin was rejected.`,
        undefined,
        'Ollama requires cross-origin permissions. Start Ollama with: OLLAMA_ORIGINS="*" ollama serve'
      );
    }

    if (err instanceof ProviderError) return err;

    if (
      msg.includes('Failed to fetch') ||
      msg.includes('NetworkError') ||
      msg.includes('CORS') ||
      msg.includes('origin')
    ) {
      return new ProviderError(
        'NETWORK_ERROR',
        `Cannot reach provider at ${this.config.baseUrl}`,
        undefined,
        'Verify that the server is running and the URL is accessible from your browser.'
      );
    }

    return new ProviderError('UNKNOWN_ERROR', msg);
  }

  private handleFetchError(err: unknown): never {
    throw this.normalizeError(err);
  }
}
