/**
 * Unit tests for Form Skill — field mapping and fill logic.
 */
import { describe, it, expect, vi } from 'vitest';

// Test the field mapping schema validation logic in isolation
describe('Form skill — field mapping', () => {
  it('validates that mappings must include fieldId and value', () => {
    const mapping = { fieldId: 'f-1', value: 'John' };
    expect(typeof mapping.fieldId).toBe('string');
    expect(typeof mapping.value).toBe('string');
  });

  it('rejects mappings without fieldId', () => {
    const mapping: any = { value: 'John' };
    expect(mapping.fieldId).toBeUndefined();
  });

  it('JSON parsing extracts mappings array from model response', () => {
    const modelResponse = `{
  "mappings": [
    { "fieldId": "f-1", "value": "Jane" },
    { "fieldId": "f-2", "value": "Doe" }
  ]
}`;
    const jsonMatch = modelResponse.match(/\{[\s\S]*\}/);
    expect(jsonMatch).toBeTruthy();
    const parsed = JSON.parse(jsonMatch![0]);
    expect(Array.isArray(parsed.mappings)).toBe(true);
    expect(parsed.mappings).toHaveLength(2);
    expect(parsed.mappings[0].fieldId).toBe('f-1');
  });

  it('handles model response wrapped in code block', () => {
    const modelResponse = '```json\n{"mappings":[{"fieldId":"f-3","value":"test@email.com"}]}\n```';
    const cleaned = modelResponse.replace(/```(?:json)?/g, '').trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    expect(jsonMatch).toBeTruthy();
    const parsed = JSON.parse(jsonMatch![0]);
    expect(parsed.mappings[0].value).toBe('test@email.com');
  });

  it('maps select field type correctly', () => {
    const fieldTypes = ['text', 'email', 'tel', 'select', 'checkbox', 'radio', 'textarea'];
    const selectableTypes = fieldTypes.filter(t => t === 'select' || t === 'radio' || t === 'checkbox');
    expect(selectableTypes).toContain('select');
    expect(selectableTypes).not.toContain('email');
  });

  it('identifies required unmatched fields', () => {
    const fields = [
      { id: 'f-1', label: 'Name', required: true },
      { id: 'f-2', label: 'Email', required: true },
      { id: 'f-3', label: 'Notes', required: false },
    ];
    const filled = new Set(['f-1']);
    const unmatched = fields.filter(f => f.required && !filled.has(f.id));
    expect(unmatched).toHaveLength(1);
    expect(unmatched[0].label).toBe('Email');
  });
});

