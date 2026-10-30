import { describe, it, expect } from 'vitest';
import { assessActionRisk } from '@/tools/risk';

describe('Risk Assessor', () => {
  it('rates generic clicks as LOW risk', () => {
    const r = assessActionRisk('page_click', { elementId: 1 }, 'Learn More');
    expect(r.level).toBe('LOW');
  });

  it('rates submit button clicks as HIGH risk', () => {
    const r = assessActionRisk('page_click', { elementId: 4 }, 'Submit Application');
    expect(r.level).toBe('HIGH');
    expect(r.reason).toContain('submission');
  });

  it('rates buy/purchase button clicks as HIGH risk', () => {
    const r = assessActionRisk('page_click', { elementId: 5 }, 'Buy Now');
    expect(r.level).toBe('HIGH');
    expect(r.reason).toContain('Financial');
  });

  it('rates delete button clicks as HIGH risk', () => {
    const r = assessActionRisk('page_click', { elementId: 6 }, 'Delete Account');
    expect(r.level).toBe('HIGH');
    expect(r.reason).toContain('Destructive');
  });

  it('rates page_type as LOW risk', () => {
    const r = assessActionRisk('page_type', { elementId: 2, text: 'hello' });
    expect(r.level).toBe('LOW');
  });

  it('rates page_navigate as LOW risk', () => {
    const r = assessActionRisk('page_navigate', { url: 'https://example.com' });
    expect(r.level).toBe('LOW');
  });

  it('includes helpful actionSummary in result', () => {
    const r = assessActionRisk('page_type', { elementId: 3, text: 'Alice' });
    expect(r.actionSummary).toContain('Type');
  });

  it('detects "Confirm" as HIGH risk', () => {
    const r = assessActionRisk('page_click', { elementId: 7 }, 'Confirm Purchase');
    expect(r.level).toBe('HIGH');
  });
});

