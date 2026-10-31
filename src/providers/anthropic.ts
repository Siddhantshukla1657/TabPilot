import {
  ChatCompletionRequest,
  ChatCompletionResponse,
  ConnectionTestResult,
  ProviderConfig,
  ProviderError,
  ToolCall,
} from '@/types/llm';
import { BaseAdapter } from './base';

export class AnthropicAdapter extends BaseAdapter {
  constructor(config: ProviderConfig) {
    super(config);
  }

  private cleanBaseUrl(): string {
    return this.config.baseUrl.replace(/\/+$/, '');
  }

  async testConnection(): Promise<ConnectionTestResult> {
    try {
      const res = await this.chat({
        messages: [{ role: 'user', content: 'Say OK' }],
        maxTokens: 5,
      });
      return {
        ok: true,
        message: `Connected to Claude successfully! Response: "${res.text.trim()}".`,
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

  private getCleanKey(): string {
    const raw = this.config.apiKey || '';
    return raw.trim().replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '');
  }

  async chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    const cleanKey = this.getCleanKey();
    if (!cleanKey) {
      throw new ProviderError(
        'INVALID_KEY',
        `No API key configured for ${this.config.name}. Please paste your Anthropic API key and click Save.`,
        401,
        `Enter your API key for ${this.config.name}.`
      );
    }

    const base = this.cleanBaseUrl();
    const model = request.model || this.config.defaultModel;

    let systemPrompt: string | undefined;
    const formattedMessages: any[] = [];

    for (const msg of request.messages) {
      if (msg.role === 'system') {
        systemPrompt = typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content);
        continue;
      }

      if (msg.role === 'tool') {
        formattedMessages.push({
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: msg.toolCallId,
              content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
            },
          ],
        });
        continue;
      }

      if (typeof msg.content === 'string') {
        const contentParts: any[] = [{ type: 'text', text: msg.content }];
        if (msg.toolCalls && msg.toolCalls.length > 0) {
          for (const tc of msg.toolCalls) {
            contentParts.push({
              type: 'tool_use',
              id: tc.id,
              name: tc.name,
              input: tc.arguments,
            });
          }
        }
        formattedMessages.push({
          role: msg.role === 'assistant' ? 'assistant' : 'user',
          content: contentParts,
        });
        continue;
      }

      // Multipart content (text + images)
      const contentParts: any[] = [];
      for (const part of msg.content) {
        if (part.type === 'text') {
          contentParts.push({ type: 'text', text: part.text });
        } else if (part.type === 'image') {
          contentParts.push({
            type: 'image',
            source: {
              type: 'base64',
              media_type: part.mimeType,
              data: part.dataBase64,
            },
          });
        }
      }
      formattedMessages.push({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: contentParts,
      });
    }

    const body: Record<string, unknown> = {
      model,
      messages: formattedMessages,
      max_tokens: request.maxTokens || 1024,
      temperature: request.temperature ?? 0.2,
    };

    if (systemPrompt) {
      body.system = systemPrompt;
    }

    if (request.tools && request.tools.length > 0) {
      body.tools = request.tools.map((t) => ({
        name: t.name,
        description: t.description,
        input_schema: t.parameters,
      }));
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-api-key': cleanKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
      ...this.config.customHeaders,
    };

    try {
      const res = await this.fetchWithRetry(`${base}/messages`, {
        method: 'POST',
        headers,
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
      let text = '';
      const toolCalls: ToolCall[] = [];

      if (Array.isArray(data.content)) {
        for (const item of data.content) {
          if (item.type === 'text') {
            text += item.text;
          } else if (item.type === 'tool_use') {
            toolCalls.push({
              id: item.id,
              name: item.name,
              arguments: item.input || {},
            });
          }
        }
      }

      return {
        text,
        toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
        usage: data.usage
          ? {
              promptTokens: data.usage.input_tokens || 0,
              completionTokens: data.usage.output_tokens || 0,
              totalTokens: (data.usage.input_tokens || 0) + (data.usage.output_tokens || 0),
            }
          : undefined,
        model: data.model || model,
      };
    } catch (err) {
      throw this.normalizeError(err);
    }
  }

  private createErrorFromStatus(status: number, errData: any): ProviderError {
    const rawMessage = errData?.error?.message || errData?.message || JSON.stringify(errData);

    if (status === 401 || status === 403) {
      return new ProviderError(
        'INVALID_KEY',
        `Anthropic authentication failed: ${rawMessage}`,
        401,
        'Check that your Anthropic Claude API key is correct in TabPilot settings and has sufficient credit balance.'
      );
    }
    if (status === 404) {
      return new ProviderError(
        'MODEL_NOT_FOUND',
        `Anthropic model not found: ${rawMessage}`,
        404,
        'Verify that the requested model exists and is enabled on your Anthropic account.'
      );
    }
    if (status === 429) {
      return new ProviderError(
        'RATE_LIMITED',
        `Anthropic rate limit reached: ${rawMessage}`,
        429,
        'Please wait a short while or check your Anthropic API usage tier.'
      );
    }
    return new ProviderError('UNKNOWN_ERROR', `Anthropic error (${status}): ${rawMessage}`, status);
  }

  private normalizeError(err: unknown): ProviderError {
    if (err instanceof ProviderError) return err;
    const msg = err instanceof Error ? err.message : String(err);
    return new ProviderError('UNKNOWN_ERROR', msg);
  }
}

