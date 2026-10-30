import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AnthropicAdapter } from '@/providers/anthropic';
import { ProviderConfig } from '@/types/llm';

describe('AnthropicAdapter', () => {
  const config: ProviderConfig = {
    id: 'claude',
    kind: 'claude',
    name: 'Anthropic Claude',
    baseUrl: 'https://api.anthropic.com/v1',
    apiKey: 'sk-ant-test-key',
    defaultModel: 'claude-3-5-haiku-20241022',
    enabled: true,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('separates system prompt, sets dangerous browser header, and maps tool_use', async () => {
    const mockResponse = {
      id: 'msg_1',
      model: 'claude-3-5-haiku-20241022',
      content: [
        { type: 'text', text: 'Executing your request.' },
        {
          type: 'tool_use',
          id: 'toolu_123',
          name: 'video_seek',
          input: { secondsRemaining: 5 },
        },
      ],
      usage: {
        input_tokens: 30,
        output_tokens: 20,
      },
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    } as any);

    const adapter = new AnthropicAdapter(config);
    const result = await adapter.chat({
      messages: [
        { role: 'system', content: 'You are a helpful browser agent.' },
        { role: 'user', content: 'Skip to last 5 seconds' },
      ],
      tools: [
        {
          name: 'video_seek',
          description: 'Seek video player',
          parameters: {
            type: 'object',
            properties: { secondsRemaining: { type: 'number' } },
            required: ['secondsRemaining'],
          },
        },
      ],
    });

    expect(fetchSpy).toHaveBeenCalled();
    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://api.anthropic.com/v1/messages');

    const headers = options?.headers as Record<string, string>;
    expect(headers['x-api-key']).toBe('sk-ant-test-key');
    expect(headers['anthropic-version']).toBe('2023-06-01');
    expect(headers['anthropic-dangerous-direct-browser-access']).toBe('true');

    const body = JSON.parse(options?.body as string);
    expect(body.system).toBe('You are a helpful browser agent.');
    expect(body.tools[0].name).toBe('video_seek');
    expect(body.tools[0].input_schema).toBeDefined();

    expect(result.text).toBe('Executing your request.');
    expect(result.toolCalls).toHaveLength(1);
    expect(result.toolCalls?.[0].name).toBe('video_seek');
    expect(result.toolCalls?.[0].arguments).toEqual({ secondsRemaining: 5 });
    expect(result.usage?.totalTokens).toBe(50);
  });
});

