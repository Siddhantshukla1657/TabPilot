import { describe, it, expect } from 'vitest';
import { LoopGuards } from '@/core/guards';

describe('LoopGuards', () => {
  it('halts when step limit is exceeded', () => {
    const guards = new LoopGuards(3);
    guards.recordAction('page_click', { elementId: 1 });
    guards.recordAction('page_click', { elementId: 2 });
    guards.recordAction('page_click', { elementId: 3 });
    const res = guards.recordAction('page_click', { elementId: 4 });
    expect(res.shouldHalt).toBe(true);
    expect(res.reason).toContain('maximum step limit');
  });

  it('halts when same action repeats maxRepeats times in a row', () => {
    const guards = new LoopGuards(25, 3, 3);
    guards.recordAction('page_click', { elementId: 5 });
    guards.recordAction('page_click', { elementId: 5 });
    const final = guards.recordAction('page_click', { elementId: 5 });
    expect(final.shouldHalt).toBe(true);
    expect(final.reason).toContain('Loop detected');
  });

  it('allows varied actions without halting', () => {
    const guards = new LoopGuards(25, 3, 3);
    expect(guards.recordAction('page_click', { elementId: 1 }).shouldHalt).toBe(false);
    expect(guards.recordAction('page_type', { elementId: 2, text: 'hello' }).shouldHalt).toBe(false);
    expect(guards.recordAction('page_click', { elementId: 3 }).shouldHalt).toBe(false);
    expect(guards.recordAction('page_scroll', { direction: 'down' }).shouldHalt).toBe(false);
  });

  it('halts on consecutive errors exceeding budget', () => {
    const guards = new LoopGuards(25, 3);
    guards.recordAction('page_click', { elementId: 99 });
    guards.recordResult(false, 'Element not found');
    guards.recordAction('page_click', { elementId: 99 });
    guards.recordResult(false, 'Element not found');
    guards.recordAction('page_click', { elementId: 99 });
    const errorCheck = guards.recordResult(false, 'Element not found');
    expect(errorCheck.shouldHalt).toBe(true);
    expect(errorCheck.reason).toContain('error budget');
  });

  it('resets consecutive error count on success', () => {
    const guards = new LoopGuards(25, 3);
    guards.recordAction('page_click', { elementId: 99 });
    guards.recordResult(false, 'Element not found');
    guards.recordAction('page_click', { elementId: 99 });
    guards.recordResult(false, 'Element not found');
    // Success resets the counter
    guards.recordAction('page_click', { elementId: 1 });
    guards.recordResult(true);
    // New errors start fresh
    guards.recordAction('page_click', { elementId: 99 });
    const res = guards.recordResult(false, 'fail');
    expect(res.shouldHalt).toBe(false);
  });

  it('tracks step count correctly', () => {
    const guards = new LoopGuards(25);
    guards.recordAction('page_click', { elementId: 1 });
    guards.recordAction('page_type', { elementId: 2, text: 'test' });
    expect(guards.getStepCount()).toBe(2);
  });
});

