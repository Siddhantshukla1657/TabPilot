import {
  ChatCompletionRequest,
  ChatCompletionResponse,
  ConnectionTestResult,
  ProviderConfig,
  ProviderError,
  ToolCall,
  ToolDefinition,
} from '@/types/llm';
import { BaseAdapter } from './base';

export class GeminiAdapter extends BaseAdapter {
  constructor(config: ProviderConfig) {
    super(config);
  }

  private cleanBaseUrl(): string {
    return this.config.baseUrl.replace(/\/+$/, '');
  }

  async listModels(): Promise<string[]> {
    const base = this.cleanBaseUrl();
    const apiKey = this.config.apiKey.trim();
    if (!apiKey) return [];

    try {
      const res = await this.fetchWithRetry(`${base}/models?key=${apiKey}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.models)) {
          return data.models
            .map((m: any) => m.name.replace(/^models\//, ''))
            .filter((name: string) => name.includes('gemini'));
        }
      }
    } catch {
      // Ignore
    }
    return [];
  }

  async testConnection(): Promise<ConnectionTestResult> {
    try {
      const models = await this.listModels();
      if (models.length > 0) {
        return {
          ok: true,
          message: `Connected to Gemini! Found ${models.length} Gemini models.`,
          modelsCount: models.length,
          availableModels: models,
        };
      }

      const res = await this.chat({
        messages: [{ role: 'user', content: 'Say OK' }],
        maxTokens: 5,
      });

      return {
        ok: true,
        message: `Connected to Gemini! Model replied: "${res.text.trim()}".`,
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

  private sanitizeParameters(params: any): any {
    if (!params || typeof params !== 'object') return params;
    const clean: any = {};
    if (params.type) clean.type = params.type;
    if (params.description) clean.description = params.description;
    if (params.enum) clean.enum = params.enum;
    if (params.items) clean.items = this.sanitizeParameters(params.items);
    if (params.properties) {
      clean.properties = {};
      for (const [key, val] of Object.entries(params.properties)) {
        clean.properties[key] = this.sanitizeParameters(val);
      }
    }
    if (params.required) clean.required = params.required;
    return clean;
  }

  private getCleanKey(): string {
    const raw = this.config.apiKey || '';
    return raw.trim().replace(/^["']|["']$/g, '').replace(/^Bearer\s+/i, '');
  }

  async chat(request: ChatCompletionRequest): Promise<ChatCompletionResponse> {
    const apiKey = this.getCleanKey();
    if (!apiKey) {
      throw new ProviderError(
        'INVALID_KEY',
        `No API key configured for ${this.config.name}. Please paste your Gemini API key and click Save.`,
        401,
        `Enter your API key for ${this.config.name}.`
      );
    }

    const base = this.cleanBaseUrl();
    const model = (request.model || this.config.defaultModel).replace(/^models\//, '');

    let systemInstruction: { parts: { text: string }[] } | undefined;
    const contents: any[] = [];

    for (const msg of request.messages) {
      if (msg.role === 'system') {
        const text = typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content);
        systemInstruction = { parts: [{ text }] };
        continue;
      }

      const role = msg.role === 'assistant' ? 'model' : 'user';

      if (msg.role === 'tool') {
        contents.push({
          role: 'user',
          parts: [
            {
              functionResponse: {
                name: msg.name || 'tool_result',
                response: {
                  content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content),
                },
              },
            },
          ],
        });
        continue;
      }

      const parts: any[] = [];
      if (typeof msg.content === 'string') {
        parts.push({ text: msg.content });
      } else {
        for (const part of msg.content) {
          if (part.type === 'text') {
            parts.push({ text: part.text });
          } else if (part.type === 'image') {
            parts.push({
              inlineData: {
                mimeType: part.mimeType,
                data: part.dataBase64,
              },
            });
          }
        }
      }

      if (msg.toolCalls && msg.toolCalls.length > 0) {
        for (const tc of msg.toolCalls) {
          parts.push({
            functionCall: {
              name: tc.name,
              args: tc.arguments,
            },
          });
        }
      }

      contents.push({ role, parts });
    }

    const body: Record<string, unknown> = {
      contents,
      generationConfig: {
        temperature: request.temperature ?? 0.2,
        maxOutputTokens: request.maxTokens || 1024,
      },
    };

    if (systemInstruction) {
      body.systemInstruction = systemInstruction;
    }

    if (request.tools && request.tools.length > 0) {
      body.tools = [
        {
          functionDeclarations: request.tools.map((t: ToolDefinition) => ({
            name: t.name,
            description: t.description,
            parameters: this.sanitizeParameters(t.parameters),
          })),
        },
      ];
    }

    const url = `${base}/models/${model}:generateContent?key=${apiKey}`;

    try {
      const res = await this.fetchWithRetry(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...this.config.customHeaders,
        },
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
      const candidate = data.candidates?.[0];
      const parts = candidate?.content?.parts || [];

      let text = '';
      const toolCalls: ToolCall[] = [];

      for (const part of parts) {
        if (part.text) {
          text += part.text;
        }
        if (part.functionCall) {
          toolCalls.push({
            id: `call_${Math.random().toString(36).slice(2, 9)}`,
            name: part.functionCall.name,
            arguments: part.functionCall.args || {},
          });
        }
      }

      return {
        text,
        toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
        usage: data.usageMetadata
          ? {
              promptTokens: data.usageMetadata.promptTokenCount || 0,
              completionTokens: data.usageMetadata.candidatesTokenCount || 0,
              totalTokens: data.usageMetadata.totalTokenCount || 0,
            }
          : undefined,
        model,
      };
    } catch (err) {
      throw this.normalizeError(err);
    }
  }

  private createErrorFromStatus(status: number, errData: any): ProviderError {
    const rawMessage = errData?.error?.message || errData?.message || JSON.stringify(errData);

    if (status === 400 && (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('API key not valid'))) {
      return new ProviderError(
        'INVALID_KEY',
        `Google Gemini API key is invalid: ${rawMessage}`,
        400,
        'Please verify your Gemini API key in TabPilot settings.'
      );
    }
    if (status === 404) {
      return new ProviderError(
        'MODEL_NOT_FOUND',
        `Gemini model not found: ${rawMessage}`,
        404,
        'Verify that the Gemini model name is available on your account.'
      );
    }
    if (status === 429) {
      return new ProviderError(
        'RATE_LIMITED',
        `Gemini rate limit exceeded: ${rawMessage}`,
        429,
        'Wait a moment or check your Google AI Studio quota.'
      );
    }
    return new ProviderError('UNKNOWN_ERROR', `Gemini error (${status}): ${rawMessage}`, status);
  }

  private normalizeError(err: unknown): ProviderError {
    if (err instanceof ProviderError) return err;
    const msg = err instanceof Error ? err.message : String(err);
    return new ProviderError('UNKNOWN_ERROR', msg);
  }
}

