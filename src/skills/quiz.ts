/**
 * Quiz Skill — background-side orchestration.
 *
 * 1. Content script scans for questions (fieldset, question text, options).
 * 2. Calls quiz model role with structured question list.
 * 3. Validates answers against schema; one re-ask on failure.
 * 4. Clicks/fills answers and advances to next question.
 */

import type { IPCMessage, IPCResponse } from '@/types/ipc';
import type { ChatMessage, ImageContentPart } from '@/types/llm';
import { createProviderAdapter } from '@/providers/factory';
import { getRoleMappings, getStoredProviders } from '@/storage/local';

// ----------------------------------------------------------------
// Types
// ----------------------------------------------------------------

export interface QuizOption {
  index: number;
  text: string;
  elementId: string;  // data-tp-id of the radio/checkbox input or option
}

export interface QuizQuestion {
  questionId: string;
  questionText: string;
  type: 'single' | 'multi' | 'text';  // single-choice, multi-choice, free text
  options?: QuizOption[];              // for single/multi
  inputElementId?: string;            // for text answers
  imageUrl?: string;                  // optional image associated with question
}

export interface QuizSchema {
  questions: QuizQuestion[];
  nextButtonId?: string;
  submitButtonId?: string;
}

export interface QuizAnswer {
  questionId: string;
  choiceIndices?: number[];  // for single/multi
  textAnswer?: string;       // for free text
  rationale?: string;        // model's reasoning (stripped before filling)
}

export interface QuizFillResult {
  answered: QuizAnswer[];
  skipped: string[];         // questionIds skipped due to missing info
}

// ----------------------------------------------------------------
// IPC helpers
// ----------------------------------------------------------------

async function sendToContent(tabId: number, msg: IPCMessage): Promise<IPCResponse> {
  return (await chrome.tabs.sendMessage(tabId, msg)) as IPCResponse;
}

// ----------------------------------------------------------------
// Step 1: Scan page for quiz questions
// ----------------------------------------------------------------

export async function scanQuizQuestions(tabId: number): Promise<QuizSchema> {
  const resp = await sendToContent(tabId, { type: 'content.quiz.scan' });
  if (!(resp as any).ok) throw new Error(`Quiz scan failed: ${(resp as any).error}`);
  return (resp as any).schema as QuizSchema;
}

// ----------------------------------------------------------------
// Step 2: Get answers from quiz model
// ----------------------------------------------------------------

export async function getAnswersFromLLM(
  schema: QuizSchema,
  captureScreenshot?: () => Promise<ImageContentPart | null>,
): Promise<QuizAnswer[]> {
  const providers = await getStoredProviders();
  const mappings = await getRoleMappings();

  const quizRole = mappings.find(m => m.role === 'quiz');
  if (!quizRole) throw new Error('No quiz model configured in Settings → Models.');

  const provider = providers.find(p => p.id === quizRole.providerId && p.enabled);
  if (!provider) throw new Error(`Quiz provider "${quizRole.providerId}" not found or disabled.`);

  const adapter = createProviderAdapter(provider);

  const systemPrompt = `You are a quiz-answering assistant. Given a list of questions, answer each one accurately.
Output a JSON object with an "answers" array. Each item must have:
  - "questionId": string (match exactly)
  - "choiceIndices": number[] (for single/multi choice — 0-based indices of selected options)
  - "textAnswer": string (for free-text questions only)
  - "rationale": string (brief explanation of your answer — this won't be submitted)

Output ONLY valid JSON — no explanation outside the JSON object.

Format:
{
  "answers": [
    { "questionId": "<id>", "choiceIndices": [0], "rationale": "..." },
    { "questionId": "<id>", "textAnswer": "Paris", "rationale": "..." }
  ]
}`;

  // Build user message content
  const questionsText = schema.questions.map(q => {
    let text = `Question ID: ${q.questionId}\nType: ${q.type}\nQuestion: ${q.questionText}`;
    if (q.options && q.options.length > 0) {
      text += '\nOptions:\n' + q.options.map(o => `  [${o.index}] ${o.text}`).join('\n');
    }
    if (q.imageUrl) text += `\n[Image attached]`;
    return text;
  }).join('\n\n---\n\n');

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: `Please answer the following quiz questions:\n\n${questionsText}` },
  ];

  // Attempt with optional screenshot for vision-capable models
  let response = await adapter.chat({ messages, model: quizRole.model });

  // Parse response — with one retry on malformed JSON
  let text = response.text ?? '';
  let jsonMatch = text.match(/\{[\s\S]*\}/);

  if (!jsonMatch && captureScreenshot) {
    // Re-try with screenshot if available
    const screenshot = await captureScreenshot();
    if (screenshot) {
      const visionMessages: ChatMessage[] = [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: [
            { type: 'text', text: `Please answer the following quiz questions:\n\n${questionsText}` },
            screenshot,
          ],
        },
      ];
      response = await adapter.chat({ messages: visionMessages, model: quizRole.model });
      text = response.text ?? '';
      jsonMatch = text.match(/\{[\s\S]*\}/);
    }
  }

  if (!jsonMatch) throw new Error('Quiz model returned invalid JSON.');

  let parsed: any;
  try {
    parsed = JSON.parse(jsonMatch[0]);
  } catch {
    // One repair attempt: ask model to fix its JSON
    const repairMessages: ChatMessage[] = [
      ...messages,
      { role: 'assistant', content: text },
      { role: 'user', content: 'Your response was not valid JSON. Please output ONLY the JSON object, nothing else.' },
    ];
    const repairResp = await adapter.chat({ messages: repairMessages, model: quizRole.model });
    const repairText = repairResp.text ?? '';
    const repairMatch = repairText.match(/\{[\s\S]*\}/);
    if (!repairMatch) throw new Error('Quiz model failed to produce valid JSON after repair attempt.');
    parsed = JSON.parse(repairMatch[0]);
  }

  if (!Array.isArray(parsed.answers)) throw new Error('Quiz response missing "answers" array.');
  return parsed.answers as QuizAnswer[];
}

// ----------------------------------------------------------------
// Step 3: Fill answers on the page
// ----------------------------------------------------------------

export async function fillQuizAnswers(
  tabId: number,
  schema: QuizSchema,
  answers: QuizAnswer[],
): Promise<QuizFillResult> {
  const answered: QuizAnswer[] = [];
  const skipped: string[] = [];

  for (const answer of answers) {
    const question = schema.questions.find(q => q.questionId === answer.questionId);
    if (!question) {
      skipped.push(answer.questionId);
      continue;
    }

    if (question.type === 'text' && answer.textAnswer && question.inputElementId) {
      const resp = await sendToContent(tabId, {
        type: 'content.action',
        action: 'page_type',
        args: { elementId: question.inputElementId, text: answer.textAnswer },
      });
      if ((resp as any).ok) answered.push(answer);
      else skipped.push(answer.questionId);

    } else if ((question.type === 'single' || question.type === 'multi') && answer.choiceIndices && question.options) {
      let allOk = true;
      for (const idx of answer.choiceIndices) {
        const option = question.options.find(o => o.index === idx);
        if (!option) { allOk = false; continue; }

        const resp = await sendToContent(tabId, {
          type: 'content.action',
          action: 'page_click',
          args: { elementId: option.elementId },
        });
        if (!(resp as any).ok) allOk = false;
      }
      if (allOk) answered.push(answer);
      else skipped.push(answer.questionId);

    } else {
      skipped.push(answer.questionId);
    }
  }

  return { answered, skipped };
}

// ----------------------------------------------------------------
// Step 4: Advance to next question / submit
// ----------------------------------------------------------------

export async function advanceQuiz(tabId: number, schema: QuizSchema): Promise<IPCResponse> {
  const buttonId = schema.nextButtonId ?? schema.submitButtonId;
  if (!buttonId) {
    return { ok: false, error: 'No next/submit button found.' } as any;
  }
  return sendToContent(tabId, {
    type: 'content.action',
    action: 'page_click',
    args: { elementId: buttonId },
  });
}

