import { getElementBySnapshotId } from './snapshot';

export interface ActionResult {
  ok: boolean;
  error?: string;
  targetText?: string;
}

function flashElement(el: Element): void {
  const originalOutline = (el as HTMLElement).style.outline;
  const originalTransition = (el as HTMLElement).style.transition;
  (el as HTMLElement).style.transition = 'outline 0.15s ease-in-out';
  (el as HTMLElement).style.outline = '3px solid #6366f1';
  setTimeout(() => {
    (el as HTMLElement).style.outline = originalOutline;
    (el as HTMLElement).style.transition = originalTransition;
  }, 600);
}

export async function executeClick(elementId: number): Promise<ActionResult> {
  const el = getElementBySnapshotId(elementId) || document.querySelector(`[data-tp-id="${elementId}"]`);
  if (!el) {
    return { ok: false, error: `Element [${elementId}] not found on page` };
  }

  const targetText = (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 40);
  flashElement(el);

  // Scroll into view if needed
  el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });

  // Dispatches full pointer and mouse event cascade
  const rect = el.getBoundingClientRect();
  const clientX = rect.left + rect.width / 2;
  const clientY = rect.top + rect.height / 2;
  const eventOpts = { bubbles: true, cancelable: true, view: window, clientX, clientY };

  el.dispatchEvent(new PointerEvent('pointerover', eventOpts));
  el.dispatchEvent(new MouseEvent('mouseover', eventOpts));
  el.dispatchEvent(new PointerEvent('pointerdown', eventOpts));
  el.dispatchEvent(new MouseEvent('mousedown', eventOpts));

  if (el instanceof HTMLElement) {
    el.focus();
  }

  el.dispatchEvent(new PointerEvent('pointerup', eventOpts));
  el.dispatchEvent(new MouseEvent('mouseup', eventOpts));

  if (typeof (el as HTMLElement).click === 'function') {
    (el as HTMLElement).click();
  } else {
    el.dispatchEvent(new MouseEvent('click', eventOpts));
  }

  return { ok: true, targetText };
}

export async function executeType(
  elementId: number,
  text: string,
  clearFirst = true
): Promise<ActionResult> {
  const el = getElementBySnapshotId(elementId) || document.querySelector(`[data-tp-id="${elementId}"]`);
  if (!el) {
    return { ok: false, error: `Input [${elementId}] not found on page` };
  }

  flashElement(el);
  if (el instanceof HTMLElement) {
    el.focus();
  }

  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;

    const newValue = clearFirst ? text : el.value + text;

    if (nativeSetter) {
      nativeSetter.call(el, newValue);
    } else {
      el.value = newValue;
    }

    el.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
    el.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
    return { ok: true, targetText: el.getAttribute('placeholder') || el.name || el.id || 'input' };
  }

  if (el.getAttribute('contenteditable') === 'true') {
    el.textContent = clearFirst ? text : (el.textContent || '') + text;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return { ok: true, targetText: 'contenteditable' };
  }

  return { ok: false, error: `Element [${elementId}] is not an input or textarea` };
}

export async function executeSelect(elementId: number, value: string): Promise<ActionResult> {
  const el = getElementBySnapshotId(elementId) || document.querySelector(`[data-tp-id="${elementId}"]`);
  if (!el || !(el instanceof HTMLSelectElement)) {
    return { ok: false, error: `Select element [${elementId}] not found on page` };
  }

  flashElement(el);

  let matched = false;
  const targetLower = value.toLowerCase().trim();

  for (let i = 0; i < el.options.length; i++) {
    const opt = el.options[i];
    if (
      opt.value.toLowerCase().trim() === targetLower ||
      opt.text.toLowerCase().trim() === targetLower ||
      opt.text.toLowerCase().includes(targetLower)
    ) {
      el.selectedIndex = i;
      opt.selected = true;
      matched = true;
      break;
    }
  }

  if (!matched) {
    return { ok: false, error: `Option "${value}" not found in dropdown [${elementId}]` };
  }

  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));

  return { ok: true, targetText: el.options[el.selectedIndex]?.text };
}

export async function executeScroll(
  direction: 'up' | 'down' | 'top' | 'bottom',
  amount = 500
): Promise<ActionResult> {
  let top = 0;
  if (direction === 'up') top = -amount;
  else if (direction === 'down') top = amount;
  else if (direction === 'top') top = -document.body.scrollHeight;
  else if (direction === 'bottom') top = document.body.scrollHeight;

  window.scrollBy({ top, behavior: 'smooth' });
  await new Promise((resolve) => setTimeout(resolve, 300));
  return { ok: true };
}

export async function executeWait(seconds: number): Promise<ActionResult> {
  const clamped = Math.max(0.5, Math.min(seconds, 10));
  await new Promise((resolve) => setTimeout(resolve, clamped * 1000));
  return { ok: true };
}

