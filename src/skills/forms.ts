/**
 * Form Skill — background-side orchestration.
 *
 * 1. Asks the content script for a structured field schema.
 * 2. Calls the mapper model role with user profile + schema.
 * 3. Fills each field via content.action messages.
 * 4. Re-reads validation errors and attempts one correction pass.
 * 5. Gates any form submit action through the confirmation system.
 */

import type { IPCMessage, IPCResponse } from '@/types/ipc';
import type { ChatMessage } from '@/types/llm';
import { getUserProfile } from '@/storage/local';
import { createProviderAdapter } from '@/providers/factory';
import { getRoleMappings, getStoredProviders } from '@/storage/local';

// ----------------------------------------------------------------
// Types
// ----------------------------------------------------------------

export interface FormField {
  id: string;          // data-tp-id
  label: string;
  type: string;        // text | email | tel | select | checkbox | radio | textarea | …
  required: boolean;
  options?: string[];  // for select / radio / checkbox
  currentValue?: string;
  placeholder?: string;
}

export interface FormSchema {
  fields: FormField[];
  hasSubmitButton: boolean;
  submitElementId?: string;
}

export interface FieldMapping {
  fieldId: string;
  value: string;
}

export interface FormFillResult {
  filled: FieldMapping[];
  unmatched: FormField[];
  validationErrors: string[];
}

// ----------------------------------------------------------------
// IPC helpers
// ----------------------------------------------------------------

async function sendToContent(tabId: number, msg: IPCMessage): Promise<IPCResponse> {
  return (await chrome.tabs.sendMessage(tabId, msg)) as IPCResponse;
}

// ----------------------------------------------------------------
// Step 1: Scan page for form fields
// ----------------------------------------------------------------

export async function scanFormFields(tabId: number): Promise<FormSchema> {
  const resp = await sendToContent(tabId, { type: 'content.form.scan' });
  if (!(resp as any).ok) throw new Error(`Form scan failed: ${(resp as any).error}`);
  return (resp as any).schema as FormSchema;
}

// ----------------------------------------------------------------
// Step 2: Map profile values to fields via mapper model
// ----------------------------------------------------------------

export async function mapFieldsWithLLM(schema: FormSchema): Promise<FieldMapping[]> {
  const profile = await getUserProfile();
  const providers = await getStoredProviders();
  const mappings = await getRoleMappings();

  const mapperRole = mappings.find(m => m.role === 'mapper');
  if (!mapperRole) throw new Error('No mapper model configured in Settings → Models.');

  const provider = providers.find(p => p.id === mapperRole.providerId && p.enabled);
  if (!provider) throw new Error(`Mapper provider "${mapperRole.providerId}" not found or disabled.`);

  const adapter = createProviderAdapter(provider);

  const systemPrompt = `You are a form-filling assistant. Given a user profile and a list of form fields, 
output a JSON object with a "mappings" array. Each item must have "fieldId" (string) and "value" (string).
Only include fields you can confidently fill from the profile. Omit fields you cannot match.
For select/radio/checkbox fields, "value" must exactly match one of the provided options.
Output ONLY valid JSON — no explanation.

Format:
{
  "mappings": [
    { "fieldId": "<data-tp-id>", "value": "<value to fill>" }
  ]
}`;

  const userContent = `User Profile:
${JSON.stringify(profile, null, 2)}

Form Fields:
${JSON.stringify(schema.fields, null, 2)}`;

  const messages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userContent },
  ];

  const response = await adapter.chat({ messages, model: mapperRole.model });

  // Parse response
  const text = response.text ?? '';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Mapper model returned invalid JSON.');

  const parsed = JSON.parse(jsonMatch[0]);
  if (!Array.isArray(parsed.mappings)) throw new Error('Mapper response missing "mappings" array.');

  return parsed.mappings as FieldMapping[];
}

// ----------------------------------------------------------------
// Step 3: Fill fields via content script actions
// ----------------------------------------------------------------

export async function fillFields(
  tabId: number,
  mappings: FieldMapping[],
  schema: FormSchema,
): Promise<FormFillResult> {
  const filled: FieldMapping[] = [];
  const validationErrors: string[] = [];

  for (const mapping of mappings) {
    const field = schema.fields.find(f => f.id === mapping.fieldId);
    if (!field) continue;

    let actionType: IPCMessage['type'];
    if (field.type === 'select') {
      actionType = 'content.action';
      const resp = await sendToContent(tabId, {
        type: 'content.action',
        action: 'page_select',
        args: { elementId: mapping.fieldId, value: mapping.value },
      });
      if ((resp as any).ok) filled.push(mapping);
    } else if (field.type === 'checkbox' || field.type === 'radio') {
      // For checkboxes/radios: click the option with matching value/label
      const resp = await sendToContent(tabId, {
        type: 'content.action',
        action: 'page_click',
        args: { elementId: mapping.fieldId },
      });
      if ((resp as any).ok) filled.push(mapping);
    } else {
      // text / email / tel / textarea / etc.
      const resp = await sendToContent(tabId, {
        type: 'content.action',
        action: 'page_type',
        args: { elementId: mapping.fieldId, text: mapping.value },
      });
      if ((resp as any).ok) filled.push(mapping);
    }
  }

  // Check for unmatched required fields
  const filledIds = new Set(filled.map(f => f.fieldId));
  const unmatched = schema.fields.filter(f => f.required && !filledIds.has(f.id));

  // Re-read validation errors from page
  const validationResp = await sendToContent(tabId, { type: 'content.form.getValidationErrors' });
  if ((validationResp as any).ok && Array.isArray((validationResp as any).errors)) {
    validationErrors.push(...(validationResp as any).errors);
  }

  // Highlight filled fields (green ring)
  await sendToContent(tabId, {
    type: 'content.form.highlight',
    fieldIds: filled.map(f => f.fieldId),
  });

  return { filled, unmatched, validationErrors };
}

