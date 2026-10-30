import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OpenAICompatAdapter } from '@/providers/openai-compat';
import { ProviderConfig } from '@/types/llm';

describe('OpenAICompatAdapter', () => {
  const config: ProviderConfig = {
    id: 'openai',
    kind: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: 'sk-test-12345',
    defaultModel: 'gpt-4o-mini',
    enabled: true,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('formats chat requests and parses tool calls correctly', async () => {
    const mockResponse = {
      id: 'chatcmpl-1',
      model: 'gpt-4o-mini',
      choices: [
        {
          message: {
            role: 'assistant',
            content: null,
            tool_calls: [
              {
                id: 'call_abc',
                type: 'function',
                function: {
                  name: 'page_click',
                  arguments: JSON.stringify({ elementId: 'submit-btn' }),
                },
              },
            ],
          },
        },
      ],
      usage: {
        prompt_tokens: 15,
        completion_tokens: 10,
        total_tokens: 25,
      },
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    } as any);

    const adapter = new OpenAICompatAdapter(config);
    const result = await adapter.chat({
      messages: [{ role: 'user', content: 'Click the submit button' }],
      tools: [
        {
          name: 'page_click',
          description: 'Click an element',
          parameters: {
            type: 'object',
            properties: { elementId: { type: 'string' } },
            required: ['elementId'],
          },
        },
      ],
    });

    expect(fetchSpy).toHaveBeenCalled();
    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    expect((options?.headers as any)['Authorization']).toBe('Bearer sk-test-12345');

    const sentBody = JSON.parse(options?.body as string);
    expect(sentBody.model).toBe('gpt-4o-mini');
    expect(sentBody.tools[0].function.name).toBe('page_click');

    expect(result.toolCalls).toHaveLength(1);
    expect(result.toolCalls?.[0].name).toBe('page_click');
    expect(result.toolCalls?.[0].arguments).toEqual({ elementId: 'submit-btn' });
    expect(result.usage?.totalTokens).toBe(25);
  });

  it('maps 401 error to INVALID_KEY with helpful message', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ error: { message: 'Incorrect API key provided' } }),
    } as any);

    const adapter = new OpenAICompatAdapter(config);
    await expect(
      adapter.chat({ messages: [{ role: 'user', content: 'hi' }] })
    ).rejects.toMatchObject({
      code: 'INVALID_KEY',
    });
  });

  it('detects Ollama origin rejection and provides OLLAMA_ORIGINS hint', async () => {
    const ollamaConfig: ProviderConfig = {
      id: 'ollama',
      kind: 'ollama',
      name: 'Ollama',
      baseUrl: 'http://localhost:11434/v1',
      apiKey: '',
      defaultModel: 'llama3.2',
      enabled: true,
    };

    vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(
      new TypeError('Failed to fetch (CORS / origin blocked)')
    );

    const adapter = new OpenAICompatAdapter(ollamaConfig);
    await expect(
      adapter.chat({ messages: [{ role: 'user', content: 'hi' }] })
    ).rejects.toMatchObject({
      code: 'ORIGIN_REJECTED',
      remediation: expect.stringContaining('OLLAMA_ORIGINS'),
    });
  });
});

