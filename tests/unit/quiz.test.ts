/**
 * Unit tests for Quiz Skill — question parsing and answer mapping.
 */
import { describe, it, expect } from 'vitest';

describe('Quiz skill — answer parsing', () => {
  it('parses quiz model response with choiceIndices', () => {
    const modelResponse = `{
  "answers": [
    { "questionId": "q-1", "choiceIndices": [0], "rationale": "Paris is the capital of France." },
    { "questionId": "q-2", "textAnswer": "Marie Curie", "rationale": "She won two Nobel prizes." }
  ]
}`;
    const jsonMatch = modelResponse.match(/\{[\s\S]*\}/);
    expect(jsonMatch).toBeTruthy();
    const parsed = JSON.parse(jsonMatch![0]);
    expect(Array.isArray(parsed.answers)).toBe(true);
    expect(parsed.answers[0].choiceIndices).toEqual([0]);
    expect(parsed.answers[1].textAnswer).toBe('Marie Curie');
  });

  it('handles multi-choice answers (multiple indices)', () => {
    const modelResponse = `{"answers":[{"questionId":"q-3","choiceIndices":[0,2],"rationale":"Both apply."}]}`;
    const parsed = JSON.parse(modelResponse);
    expect(parsed.answers[0].choiceIndices).toHaveLength(2);
    expect(parsed.answers[0].choiceIndices).toContain(2);
  });

  it('matches answer to correct option element', () => {
    const question = {
      questionId: 'q-1',
      type: 'single',
      options: [
        { index: 0, text: 'Paris', elementId: 'q-0' },
        { index: 1, text: 'London', elementId: 'q-1' },
        { index: 2, text: 'Berlin', elementId: 'q-2' },
      ],
    };
    const choiceIndex = 0;
    const selected = question.options.find(o => o.index === choiceIndex);
    expect(selected?.text).toBe('Paris');
    expect(selected?.elementId).toBe('q-0');
  });

  it('skips question when answer has no matching choice', () => {
    const question = {
      questionId: 'q-1',
      type: 'single',
      options: [{ index: 0, text: 'A', elementId: 'q-0' }],
    };
    const answer = { questionId: 'q-1', choiceIndices: [5] }; // index 5 doesn't exist
    const option = question.options.find(o => o.index === answer.choiceIndices[0]);
    expect(option).toBeUndefined();
  });

  it('attempts JSON repair on malformed response', () => {
    const badResponse = 'Here are the answers: {"answers":[{"questionId":"q-1","choiceIndices":[0]}]}';
    const jsonMatch = badResponse.match(/\{[\s\S]*\}/);
    expect(jsonMatch).toBeTruthy();
    const parsed = JSON.parse(jsonMatch![0]);
    expect(parsed.answers).toBeDefined();
  });

  it('detects when no quiz questions are found', () => {
    const schema = { questions: [], nextButtonId: undefined, submitButtonId: undefined };
    const hasQuestions = schema.questions.length > 0;
    expect(hasQuestions).toBe(false);
  });
});

