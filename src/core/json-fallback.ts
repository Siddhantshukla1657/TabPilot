import { ToolCall } from '@/types/llm';

export function extractJsonToolCalls(text: string): ToolCall[] {
  const toolCalls: ToolCall[] = [];

  // 1. Look for ```json ... ``` or ``` ... ``` code blocks first
  const codeBlockRegex = /```(?:json)?\s*([\s\S]*?)\s*```/gi;
  let match: RegExpExecArray | null;

  while ((match = codeBlockRegex.exec(text)) !== null) {
    const candidate = match[1].trim();
    const calls = tryParseJsonToolCalls(candidate);
    if (calls.length > 0) toolCalls.push(...calls);
  }

  if (toolCalls.length > 0) return toolCalls;

  // 2. Scan for balanced JSON objects / arrays (handles nested braces)
  for (const candidate of extractBalancedJsonObjects(text)) {
    const calls = tryParseJsonToolCalls(candidate);
    if (calls.length > 0) toolCalls.push(...calls);
  }

  return toolCalls;
}

function extractBalancedJsonObjects(text: string): string[] {
  const results: string[] = [];
  let i = 0;
  while (i < text.length) {
    const startChar = text[i];
    if (startChar === '{' || startChar === '[') {
      const endChar = startChar === '{' ? '}' : ']';
      let depth = 0;
      let inString = false;
      let escape = false;
      const start = i;
      let closed = false;
      for (let j = i; j < text.length; j++) {
        const ch = text[j];
        if (escape) { escape = false; continue; }
        if (ch === '\\' && inString) { escape = true; continue; }
        if (ch === '"') { inString = !inString; continue; }
        if (inString) continue;
        if (ch === startChar) depth++;
        else if (ch === endChar) {
          depth--;
          if (depth === 0) {
            results.push(text.slice(start, j + 1));
            i = j + 1;
            closed = true;
            break;
          }
        }
      }
      if (!closed) break;
    } else {
      i++;
    }
  }
  return results;
}

function tryParseJsonToolCalls(jsonString: string): ToolCall[] {
  try {
    const parsed = JSON.parse(jsonString);
    if (Array.isArray(parsed)) {
      return parsed.flatMap((item) => {
        const c = normalizeToolCallObject(item);
        return c ? [c] : [];
      });
    }
    if (typeof parsed === 'object' && parsed !== null) {
      const call = normalizeToolCallObject(parsed);
      return call ? [call] : [];
    }
  } catch {
    // Malformed JSON – ignore
  }
  return [];
}

function normalizeToolCallObject(obj: any): ToolCall | null {
  const name = obj.action || obj.tool || obj.name || obj.tool_name || obj.function;
  if (!name || typeof name !== 'string') return null;

  const args = obj.args || obj.arguments || obj.parameters || obj.input || {};
  return {
    id: `call_${Math.random().toString(36).slice(2, 9)}`,
    name,
    arguments: typeof args === 'object' && args !== null ? args : {},
  };
}
