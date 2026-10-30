import { z } from 'zod';

export const PageClickSchema = z.object({
  elementId: z.number().int().describe('The [ID] of the element to click from the page snapshot'),
  description: z.string().optional().describe('Short reason for clicking this element'),
});

export const PageTypeSchema = z.object({
  elementId: z.number().int().describe('The [ID] of the input or textarea element to type into'),
  text: z.string().describe('The exact text to type into the element'),
  clearFirst: z.boolean().default(true).describe('Whether to clear any existing text first'),
});

export const PageSelectSchema = z.object({
  elementId: z.number().int().describe('The [ID] of the select element'),
  value: z.string().describe('The option value or option text to select'),
});

export const PageScrollSchema = z.object({
  direction: z.enum(['up', 'down', 'top', 'bottom']).describe('Direction to scroll'),
  amount: z.number().optional().default(500).describe('Scroll distance in pixels (default 500)'),
});

export const PageNavigateSchema = z.object({
  url: z
    .string()
    .url()
    .refine((u) => /^https?:\/\//i.test(u), {
      message: 'URL must start with http:// or https://',
    })
    .describe('The full URL to navigate to'),
});

export const PageWaitSchema = z.object({
  seconds: z.number().min(0.5).max(10).default(2).describe('Seconds to pause and wait for animations or page loads'),
});

export const PageScreenshotSchema = z.object({
  reason: z.string().describe('Why a visual screenshot is needed to understand the page state'),
});

export const DoneSchema = z.object({
  summary: z.string().describe('Final summary of what was accomplished or the answer to the user request'),
  success: z.boolean().default(true).describe('Whether the task completed successfully'),
});

export type PageClickArgs = z.infer<typeof PageClickSchema>;
export type PageTypeArgs = z.infer<typeof PageTypeSchema>;
export type PageSelectArgs = z.infer<typeof PageSelectSchema>;
export type PageScrollArgs = z.infer<typeof PageScrollSchema>;
export type PageNavigateArgs = z.infer<typeof PageNavigateSchema>;
export type PageWaitArgs = z.infer<typeof PageWaitSchema>;
export type PageScreenshotArgs = z.infer<typeof PageScreenshotSchema>;
export type DoneArgs = z.infer<typeof DoneSchema>;

