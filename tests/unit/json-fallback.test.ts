import { describe, it, expect } from 'vitest';
import { extractJsonToolCalls } from '@/core/json-fallback';

describe('JSON Fallback Parser', () => {
  it('extracts a tool call from a JSON code block', () => {
    const text = `
I'll click the submit button now.

\`\`\`json
{"action": "page_click", "args": {"elementId": 7}}
\`\`\`
    `;
    const calls = extractJsonToolCalls(text);
    expect(calls).toHaveLength(1);
    expect(calls[0].name).toBe('page_click');
    expect(calls[0].arguments).toEqual({ elementId: 7 });
  });

  it('extracts tool call using "tool" key alias', () => {
    const text = `{"tool": "page_type", "args": {"elementId": 3, "text": "hello@example.com"}}`;
    const calls = extractJsonToolCalls(text);
    expect(calls).toHaveLength(1);
    expect(calls[0].name).toBe('page_type');
    expect(calls[0].arguments).toEqual({ elementId: 3, text: 'hello@example.com' });
  });

  it('extracts tool call using "name" and "arguments" keys', () => {
    const text = `{"name": "page_navigate", "arguments": {"url": "https://example.com"}}`;
    const calls = extractJsonToolCalls(text);
    expect(calls).toHaveLength(1);
    expect(calls[0].name).toBe('page_navigate');
  });

  it('extracts multiple tool calls from an array', () => {
    const text = `\`\`\`json
[
  {"action": "page_type", "args": {"elementId": 1, "text": "Alice"}},
  {"action": "page_click", "args": {"elementId": 5}}
]
\`\`\``;
    const calls = extractJsonToolCalls(text);
    expect(calls).toHaveLength(2);
    expect(calls[0].name).toBe('page_type');
    expect(calls[1].name).toBe('page_click');
  });

  it('returns empty array for plain text with no JSON', () => {
    const text = `I need to see the current page snapshot before deciding the next action.`;
    const calls = extractJsonToolCalls(text);
    expect(calls).toHaveLength(0);
  });

  it('handles malformed JSON gracefully', () => {
    const text = `\`\`\`json\n{broken json...\`\`\``;
    expect(() => extractJsonToolCalls(text)).not.toThrow();
    const calls = extractJsonToolCalls(text);
    expect(calls).toHaveLength(0);
  });
});

