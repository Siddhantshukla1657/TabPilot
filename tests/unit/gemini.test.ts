import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GeminiAdapter } from '@/providers/gemini';
import { ProviderConfig } from '@/types/llm';

describe('GeminiAdapter', () => {
  const config: ProviderConfig = {
    id: 'gemini',
    kind: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    apiKey: 'AIzaSyTestKey123',
    defaultModel: 'gemini-2.0-flash',
    enabled: true,
  };

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('sanitizes parameters and converts functionCall correctly', async () => {
    const mockResponse = {
      candidates: [
        {
          content: {
            parts: [
              {
                functionCall: {
                  name: 'forms_fill',
                  args: { fieldId: 'email', value: 'user@example.com' },
                },
              },
            ],
          },
        },
      ],
      usageMetadata: {
        promptTokenCount: 50,
        candidatesTokenCount: 15,
        totalTokenCount: 65,
      },
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => mockResponse,
    } as any);

    const adapter = new GeminiAdapter(config);
    const result = await adapter.chat({
      messages: [{ role: 'user', content: 'Fill email field' }],
      tools: [
        {
          name: 'forms_fill',
          description: 'Fill form input',
          parameters: {
            type: 'object',
            properties: {
              fieldId: { type: 'string' },
              value: { type: 'string' },
            },
            required: ['fieldId', 'value'],
          },
        },
      ],
    });

    expect(fetchSpy).toHaveBeenCalled();
    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toContain('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent');
    expect(url).toContain('key=AIzaSyTestKey123');

    const body = JSON.parse(options?.body as string);
    expect(body.tools[0].functionDeclarations[0].name).toBe('forms_fill');

    expect(result.toolCalls).toHaveLength(1);
    expect(result.toolCalls?.[0].name).toBe('forms_fill');
    expect(result.toolCalls?.[0].arguments).toEqual({
      fieldId: 'email',
      value: 'user@example.com',
    });
    expect(result.usage?.totalTokens).toBe(65);
  });

  it('maps invalid API key to INVALID_KEY error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: false,
      status: 400,
      json: async () => ({
        error: {
          code: 400,
          message: 'API_KEY_INVALID: API key not valid. Please pass a valid API key.',
          status: 'INVALID_ARGUMENT',
        },
      }),
    } as any);

    const adapter = new GeminiAdapter(config);
    await expect(
      adapter.chat({ messages: [{ role: 'user', content: 'hello' }] })
    ).rejects.toMatchObject({
      code: 'INVALID_KEY',
    });
  });
});

