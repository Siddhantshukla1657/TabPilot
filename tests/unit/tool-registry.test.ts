import { describe, it, expect } from 'vitest';
import { validateToolArgs } from '@/tools/registry';

describe('Tool Registry – Schema Validation', () => {
  it('validates page_click with numeric elementId', () => {
    const result = validateToolArgs('page_click', { elementId: 5 });
    expect(result.elementId).toBe(5);
  });

  it('validates page_click with string elementId like "14" or "[14]"', () => {
    const res1 = validateToolArgs('page_click', { elementId: '14' });
    expect(res1.elementId).toBe(14);

    const res2 = validateToolArgs('page_click', { elementId: '[14]' });
    expect(res2.elementId).toBe(14);
  });

  it('rejects page_click with missing elementId', () => {
    expect(() => validateToolArgs('page_click', {})).toThrow();
  });

  it('validates page_type and applies clearFirst default', () => {
    const result = validateToolArgs('page_type', { elementId: 2, text: 'hello' }) as any;
    expect(result.elementId).toBe(2);
    expect(result.text).toBe('hello');
    expect(result.clearFirst).toBe(true);
  });

  it('validates page_type with string elementId', () => {
    const result = validateToolArgs('page_type', { elementId: '2', text: 'hello' }) as any;
    expect(result.elementId).toBe(2);
  });

  it('validates page_scroll and applies amount default', () => {
    const result = validateToolArgs('page_scroll', { direction: 'down' }) as any;
    expect(result.direction).toBe('down');
    expect(result.amount).toBe(500);
  });

  it('rejects page_scroll with invalid direction', () => {
    expect(() => validateToolArgs('page_scroll', { direction: 'sideways' })).toThrow();
  });

  it('validates page_navigate requires a valid URL', () => {
    expect(() => validateToolArgs('page_navigate', { url: 'not-a-url' })).toThrow();
    const result = validateToolArgs('page_navigate', { url: 'https://example.com' });
    expect((result as any).url).toBe('https://example.com');
  });

  it('validates video_control schema', () => {
    const res = validateToolArgs('video_control', { action: 'seek_to_end', offsetSeconds: '5' }) as any;
    expect(res.action).toBe('seek_to_end');
    expect(res.offsetSeconds).toBe(5);
  });

  it('validates done with summary', () => {
    const result = validateToolArgs('done', { summary: 'Task completed.' }) as any;
    expect(result.summary).toBe('Task completed.');
    expect(result.success).toBe(true);
  });

  it('passes through unknown tool args without throwing', () => {
    const result = validateToolArgs('unknown_tool', { foo: 'bar' });
    expect((result as any).foo).toBe('bar');
  });
});
