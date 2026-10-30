export interface InteractiveElement {
  id: number;
  tagName: string;
  type?: string;
  role?: string;
  label: string;
  value?: string;
  checked?: boolean;
  disabled?: boolean;
  inViewport: boolean;
  rect: { top: number; left: number; width: number; height: number };
}

export interface PageSnapshot {
  url: string;
  title: string;
  elements: InteractiveElement[];
  formatted: string;
}

const SENSITIVE_INPUT_TYPES = ['password'];
const SENSITIVE_NAME_PATTERNS = [
  /password/i,
  /passwd/i,
  /cvv/i,
  /cvc/i,
  /credit.?card/i,
  /card.?number/i,
  /secret/i,
];

let nextElementId = 1;
const elementMap = new Map<number, Element>();

export function clearSnapshotMap(): void {
  nextElementId = 1;
  elementMap.clear();
}

export function getElementBySnapshotId(id: number): Element | undefined {
  return elementMap.get(id);
}

function isVisible(el: Element, style: CSSStyleDeclaration): boolean {
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function isSensitive(el: Element): boolean {
  if (el instanceof HTMLInputElement) {
    if (SENSITIVE_INPUT_TYPES.includes(el.type.toLowerCase())) {
      return true;
    }
    const nameOrId = `${el.name || ''} ${el.id || ''} ${el.placeholder || ''} ${el.getAttribute('autocomplete') || ''}`;
    for (const pat of SENSITIVE_NAME_PATTERNS) {
      if (pat.test(nameOrId)) return true;
    }
  }
  return false;
}

function isInteractive(el: Element, style: CSSStyleDeclaration): boolean {
  const tag = el.tagName.toLowerCase();
  if (['button', 'a', 'select', 'textarea', 'details', 'summary'].includes(tag)) {
    return true;
  }
  if (tag === 'input' && !['hidden', 'password'].includes((el as HTMLInputElement).type.toLowerCase())) {
    return true;
  }
  const role = el.getAttribute('role');
  if (
    role &&
    [
      'button',
      'link',
      'checkbox',
      'radio',
      'tab',
      'menuitem',
      'combobox',
      'switch',
      'searchbox',
    ].includes(role)
  ) {
    return true;
  }
  if (el.getAttribute('tabindex') === '0' || el.getAttribute('contenteditable') === 'true') {
    return true;
  }
  if (style.cursor === 'pointer' && el.children.length === 0) {
    return true;
  }
  return false;
}

function getElementLabel(el: Element): string {
  const ariaLabel = el.getAttribute('aria-label');
  if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();

  const title = el.getAttribute('title');
  if (title && title.trim()) return title.trim();

  const placeholder = el.getAttribute('placeholder');
  if (placeholder && placeholder.trim()) return placeholder.trim();

  // Associated <label>
  if (el.id) {
    const labelEl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
    if (labelEl && labelEl.textContent?.trim()) {
      return labelEl.textContent.trim().replace(/\s+/g, ' ');
    }
  }
  const parentLabel = el.closest('label');
  if (parentLabel && parentLabel.textContent?.trim()) {
    return parentLabel.textContent.trim().replace(/\s+/g, ' ');
  }

  // Inner text (truncated)
  const text = (el.textContent || '').trim().replace(/\s+/g, ' ');
  if (text.length > 0) {
    return text.length > 60 ? `${text.slice(0, 57)}...` : text;
  }

  return el.getAttribute('name') || el.id || '';
}

export function buildDomSnapshot(maxElements = 120): PageSnapshot {
  clearSnapshotMap();

  const collected: InteractiveElement[] = [];
  const viewportWidth = window.innerWidth || document.documentElement.clientWidth;
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight;

  function traverse(root: Document | ShadowRoot | Element) {
    const children = root.querySelectorAll('*');
    for (let i = 0; i < children.length; i++) {
      const el = children[i];

      // Traverse shadow roots
      if (el.shadowRoot) {
        traverse(el.shadowRoot);
      }

      if (isSensitive(el)) {
        continue;
      }

      const style = window.getComputedStyle(el);
      if (!isVisible(el, style) || !isInteractive(el, style)) {
        continue;
      }

      const rect = el.getBoundingClientRect();
      const inViewport =
        rect.bottom > 0 &&
        rect.right > 0 &&
        rect.top < viewportHeight &&
        rect.left < viewportWidth;

      const id = nextElementId++;
      el.setAttribute('data-tp-id', String(id));
      elementMap.set(id, el);

      const tag = el.tagName.toLowerCase();
      const label = getElementLabel(el);
      let value: string | undefined;

      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        value = el.value ? (el.value.length > 40 ? `${el.value.slice(0, 37)}...` : el.value) : undefined;
      } else if (el instanceof HTMLSelectElement) {
        const selectedOpt = el.options[el.selectedIndex];
        value = selectedOpt ? selectedOpt.text : undefined;
      }

      collected.push({
        id,
        tagName: tag,
        type: el instanceof HTMLInputElement ? el.type : undefined,
        role: el.getAttribute('role') || undefined,
        label,
        value,
        checked: el instanceof HTMLInputElement ? el.checked : undefined,
        disabled: (el as any).disabled || el.getAttribute('aria-disabled') === 'true',
        inViewport,
        rect: {
          top: Math.round(rect.top),
          left: Math.round(rect.left),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        },
      });
    }
  }

  traverse(document);

  // Viewport-first priority sort
  collected.sort((a, b) => {
    if (a.inViewport && !b.inViewport) return -1;
    if (!a.inViewport && b.inViewport) return 1;
    return a.rect.top - b.rect.top;
  });

  const budgetedElements = collected.slice(0, maxElements);

  // Format into compact, token-efficient text
  const lines: string[] = [
    `Current Page: "${document.title}"`,
    `URL: ${window.location.href}`,
    'Interactive Elements:',
  ];

  for (const item of budgetedElements) {
    let desc = `[${item.id}] ${item.tagName}`;
    if (item.type) desc += `[type="${item.type}"]`;
    if (item.role) desc += `[role="${item.role}"]`;
    if (item.label) desc += ` "${item.label}"`;
    if (item.value !== undefined) desc += ` value="${item.value}"`;
    if (item.checked) desc += ` (checked)`;
    if (item.disabled) desc += ` (disabled)`;
    if (!item.inViewport) desc += ` (off-screen)`;
    lines.push(desc);
  }

  return {
    url: window.location.href,
    title: document.title,
    elements: budgetedElements,
    formatted: lines.join('\n'),
  };
}

