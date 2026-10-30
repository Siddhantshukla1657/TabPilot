import { executeClick, executeScroll, executeSelect, executeType, executeWait } from '@/dom/actions';
import { buildDomSnapshot, getElementBySnapshotId } from '@/dom/snapshot';
import {
  findMainVideo,
  getVideoInfo,
  videoPlay,
  videoPause,
  videoSeekToEnd,
  videoSetRate,
  waitForVideoEnd,
} from '@/dom/video';

export default defineContentScript({
  matches: ['*://*/*'],
  allFrames: true,
  runAt: 'document_idle',
  main() {
    console.log('[TabPilot] Content script injected into:', window.location.href);

    // Cast to any to work around strict OnMessageListener typing in WXT
    (browser.runtime.onMessage as any).addListener(
      (message: any, _sender: any, sendResponse: (res: any) => void) => {
        if (!message || typeof message !== 'object') return;

        // ── Phase 2: Core messages ────────────────────────────────────────
        if (message.type === 'content.snapshot') {
          try {
            const snapshot = buildDomSnapshot();
            sendResponse({ ok: true, snapshot });
          } catch (err: any) {
            sendResponse({ ok: false, error: err?.message || String(err) });
          }
          return;
        }

        if (message.type === 'content.action') {
          handleAction(message.action ?? message.toolName, message.args)
            .then((result) => sendResponse(result))
            .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
          return true; // keep channel open for async
        }

        if (message.type === 'content.getElementText') {
          const el = getElementBySnapshotId(message.elementId);
          const text = el
            ? (el.textContent || el.getAttribute('aria-label') || el.tagName).trim()
            : '';
          sendResponse({ ok: true, text });
          return;
        }

        // ── Phase 3: Video skill ──────────────────────────────────────────
        if (message.type === 'content.video.info') {
          sendResponse(getVideoInfo(message.elementId));
          return;
        }
        if (message.type === 'content.video.play') {
          sendResponse(videoPlay(message.elementId));
          return;
        }
        if (message.type === 'content.video.pause') {
          sendResponse(videoPause(message.elementId));
          return;
        }
        if (message.type === 'content.video.seekToEnd') {
          sendResponse(videoSeekToEnd(message.offsetSeconds ?? 0, message.elementId));
          return;
        }
        if (message.type === 'content.video.setRate') {
          sendResponse(videoSetRate(message.rate, message.elementId));
          return;
        }
        if (message.type === 'content.video.waitForEnd') {
          waitForVideoEnd(message.timeoutMs ?? 30_000, message.elementId)
            .then(sendResponse)
            .catch((err) => sendResponse({ ok: false, error: String(err) }));
          return true; // async
        }

        // ── Phase 3: Form skill ───────────────────────────────────────────
        if (message.type === 'content.form.scan') {
          try {
            sendResponse({ ok: true, schema: scanFormFields() });
          } catch (err: any) {
            sendResponse({ ok: false, error: err?.message || String(err) });
          }
          return;
        }
        if (message.type === 'content.form.getValidationErrors') {
          sendResponse({ ok: true, errors: collectValidationErrors() });
          return;
        }
        if (message.type === 'content.form.highlight') {
          highlightFilledFields(message.fieldIds ?? []);
          sendResponse({ ok: true });
          return;
        }

        // ── Phase 3: Quiz skill ───────────────────────────────────────────
        if (message.type === 'content.quiz.scan') {
          try {
            sendResponse({ ok: true, schema: scanQuizQuestions() });
          } catch (err: any) {
            sendResponse({ ok: false, error: err?.message || String(err) });
          }
          return;
        }
      }
    );
  },
});

// ─────────────────────────────────────────────────────────────────────────────
// Phase 2: Page action dispatcher
// ─────────────────────────────────────────────────────────────────────────────

async function handleAction(toolName: string, args: any): Promise<any> {
  switch (toolName) {
    case 'page_click':
      return executeClick(args.elementId);
    case 'page_type':
      return executeType(args.elementId, args.text, args.clearFirst ?? true);
    case 'page_select':
      return executeSelect(args.elementId, args.value);
    case 'page_scroll':
      return executeScroll(args.direction, args.amount);
    case 'page_wait':
      return executeWait(args.seconds);
    default:
      return { ok: false, error: `Unsupported DOM action: ${toolName}` };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 3: Form scanner (content-side)
// ─────────────────────────────────────────────────────────────────────────────

interface FormFieldCS {
  id: string;
  label: string;
  type: string;
  required: boolean;
  options?: string[];
  currentValue?: string;
  placeholder?: string;
}

let _formIdCounter = 0;

function ensureFormId(el: HTMLElement): string {
  if (!el.dataset.tpId) {
    el.dataset.tpId = `f-${++_formIdCounter}`;
  }
  return el.dataset.tpId;
}

function getLabelFor(el: HTMLElement): string {
  // 1. Explicit <label for="id">
  if (el.id) {
    const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    if (label) return label.textContent?.trim() ?? '';
  }
  // 2. Wrapping <label>
  const parent = el.closest('label');
  if (parent) {
    // Remove the input's own text from the label
    const clone = parent.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('input, select, textarea').forEach(n => n.remove());
    return clone.textContent?.trim() ?? '';
  }
  // 3. aria-label / aria-labelledby
  if (el.getAttribute('aria-label')) return el.getAttribute('aria-label')!.trim();
  if (el.getAttribute('aria-labelledby')) {
    const labelled = document.getElementById(el.getAttribute('aria-labelledby')!);
    if (labelled) return labelled.textContent?.trim() ?? '';
  }
  // 4. placeholder fallback
  return (el as HTMLInputElement).placeholder?.trim() ?? '';
}

function scanFormFields() {
  const controls = Array.from(
    document.querySelectorAll<HTMLElement>(
      'input:not([type="hidden"]):not([type="password"]):not([type="submit"]):not([type="reset"]):not([type="button"]), select, textarea'
    )
  ).filter(el => {
    const style = window.getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden' && !(el as HTMLInputElement).disabled;
  });

  const fields: FormFieldCS[] = controls.map(el => {
    const id = ensureFormId(el);
    const tag = el.tagName.toLowerCase();
    const type = tag === 'select'
      ? 'select'
      : tag === 'textarea'
      ? 'textarea'
      : ((el as HTMLInputElement).type || 'text').toLowerCase();

    const field: FormFieldCS = {
      id,
      label: getLabelFor(el),
      type,
      required: (el as HTMLInputElement).required,
    };

    if (tag === 'select') {
      const sel = el as HTMLSelectElement;
      field.options = Array.from(sel.options).map(o => o.text.trim()).filter(Boolean);
      field.currentValue = sel.options[sel.selectedIndex]?.text?.trim();
    } else if (type === 'radio' || type === 'checkbox') {
      field.currentValue = (el as HTMLInputElement).checked ? 'checked' : 'unchecked';
    } else {
      field.currentValue = (el as HTMLInputElement).value;
      field.placeholder = (el as HTMLInputElement).placeholder;
    }

    return field;
  });

  // Find submit button
  const submitBtn = document.querySelector<HTMLElement>(
    'input[type="submit"], button[type="submit"], button:not([type])'
  );
  const submitId = submitBtn ? ensureFormId(submitBtn) : undefined;

  return { fields, hasSubmitButton: !!submitBtn, submitElementId: submitId };
}

function collectValidationErrors(): string[] {
  const errors: string[] = [];
  document.querySelectorAll<HTMLElement>('[aria-invalid="true"], .error, .field-error, .validation-error').forEach(el => {
    const text = el.textContent?.trim();
    if (text) errors.push(text);
  });
  return errors;
}

function highlightFilledFields(fieldIds: string[]): void {
  for (const id of fieldIds) {
    const el = document.querySelector<HTMLElement>(`[data-tp-id="${id}"]`);
    if (!el) continue;
    const prev = el.style.outline;
    el.style.outline = '2px solid #22c55e';
    el.style.outlineOffset = '2px';
    setTimeout(() => {
      el.style.outline = prev;
      el.style.outlineOffset = '';
    }, 3000);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Phase 3: Quiz scanner (content-side)
// ─────────────────────────────────────────────────────────────────────────────

let _quizIdCounter = 0;

function ensureQuizId(el: HTMLElement): string {
  if (!el.dataset.tpId) {
    el.dataset.tpId = `q-${++_quizIdCounter}`;
  }
  return el.dataset.tpId;
}

function scanQuizQuestions() {
  const questions: any[] = [];
  let nextButtonId: string | undefined;
  let submitButtonId: string | undefined;

  // Strategy 1: fieldset-based questions (most common quiz pattern)
  const fieldsets = document.querySelectorAll<HTMLFieldSetElement>('fieldset');
  for (const fs of fieldsets) {
    const legend = fs.querySelector('legend');
    const questionText = legend?.textContent?.trim() ?? fs.dataset.question ?? '';
    const questionId = ensureQuizId(fs);

    const radios = Array.from(fs.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    const checkboxes = Array.from(fs.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));

    if (radios.length > 0) {
      questions.push({
        questionId,
        questionText,
        type: 'single',
        options: radios.map((r, i) => ({
          index: i,
          text: getLabelFor(r) || r.value,
          elementId: ensureQuizId(r),
        })),
      });
    } else if (checkboxes.length > 0) {
      questions.push({
        questionId,
        questionText,
        type: 'multi',
        options: checkboxes.map((c, i) => ({
          index: i,
          text: getLabelFor(c) || c.value,
          elementId: ensureQuizId(c),
        })),
      });
    } else {
      // Free text in fieldset
      const input = fs.querySelector<HTMLInputElement | HTMLTextAreaElement>('input[type="text"], textarea');
      if (input) {
        questions.push({
          questionId,
          questionText,
          type: 'text',
          inputElementId: ensureQuizId(input),
        });
      }
    }
  }

  // Strategy 2: question containers with data attributes or common class names
  if (questions.length === 0) {
    const containers = document.querySelectorAll<HTMLElement>(
      '[data-question], .question, .quiz-question, [role="group"]'
    );
    for (const container of containers) {
      const questionText =
        container.dataset.question ||
        container.querySelector('.question-text, h3, h4, p')?.textContent?.trim() ||
        '';
      const questionId = ensureQuizId(container);

      const radios = Array.from(container.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
      if (radios.length > 0) {
        questions.push({
          questionId,
          questionText,
          type: 'single',
          options: radios.map((r, i) => ({
            index: i,
            text: getLabelFor(r) || r.value,
            elementId: ensureQuizId(r),
          })),
        });
      }
    }
  }

  // Find Next / Submit button
  const nextBtn = document.querySelector<HTMLElement>(
    'button[data-next], .next-button, button:contains("Next"), [aria-label="Next question"]'
  ) ?? document.querySelector<HTMLElement>('button');

  const submitBtn = document.querySelector<HTMLElement>(
    'input[type="submit"], button[type="submit"], button[data-submit]'
  );

  if (nextBtn) nextButtonId = ensureQuizId(nextBtn);
  if (submitBtn && submitBtn !== nextBtn) submitButtonId = ensureQuizId(submitBtn);

  return { questions, nextButtonId, submitButtonId };
}
