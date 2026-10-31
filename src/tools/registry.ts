import { ToolDefinition } from '@/types/llm';
import {
  DoneSchema,
  PageClickSchema,
  PageNavigateSchema,
  PageScreenshotSchema,
  PageScrollSchema,
  PageSelectSchema,
  PageTypeSchema,
  PageWaitSchema,
  VideoControlSchema,
} from './schemas';

export const CORE_TOOLS: ToolDefinition[] = [
  {
    name: 'page_click',
    description: 'Click on a button, link, checkbox, or interactive element on the page by its numeric ID.',
    parameters: {
      type: 'object',
      properties: {
        elementId: {
          type: 'number',
          description: 'The numeric [ID] of the element shown in the page snapshot',
        },
        description: {
          type: 'string',
          description: 'Brief reason for clicking this element',
        },
      },
      required: ['elementId'],
    },
  },
  {
    name: 'page_type',
    description: 'Type text into an input field or textarea by its numeric ID.',
    parameters: {
      type: 'object',
      properties: {
        elementId: {
          type: 'number',
          description: 'The numeric [ID] of the input field',
        },
        text: {
          type: 'string',
          description: 'The exact text value to type',
        },
        clearFirst: {
          type: 'boolean',
          description: 'Whether to clear existing text before typing (default: true)',
        },
      },
      required: ['elementId', 'text'],
    },
  },
  {
    name: 'page_select',
    description: 'Select an option in a dropdown <select> element by its ID and value.',
    parameters: {
      type: 'object',
      properties: {
        elementId: {
          type: 'number',
          description: 'The numeric [ID] of the select element',
        },
        value: {
          type: 'string',
          description: 'The option value or visible option label to choose',
        },
      },
      required: ['elementId', 'value'],
    },
  },
  {
    name: 'page_scroll',
    description: 'Scroll the web page viewport to reveal more elements or navigate through content.',
    parameters: {
      type: 'object',
      properties: {
        direction: {
          type: 'string',
          enum: ['up', 'down', 'top', 'bottom'],
          description: 'Direction to scroll',
        },
        amount: {
          type: 'number',
          description: 'Pixel distance to scroll (default 500)',
        },
      },
      required: ['direction'],
    },
  },
  {
    name: 'page_navigate',
    description: 'Navigate the current browser tab to a different web URL.',
    parameters: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'Full destination URL starting with http:// or https://',
        },
      },
      required: ['url'],
    },
  },
  {
    name: 'page_wait',
    description: 'Pause execution for a brief moment to allow page animations, popups, or network updates to settle.',
    parameters: {
      type: 'object',
      properties: {
        seconds: {
          type: 'number',
          description: 'Number of seconds to pause (between 0.5 and 10)',
        },
      },
      required: ['seconds'],
    },
  },
  {
    name: 'page_screenshot',
    description: 'Capture a visual screenshot of the current page viewport to inspect visual styling, canvas, or complex layouts.',
    parameters: {
      type: 'object',
      properties: {
        reason: {
          type: 'string',
          description: 'Reason why a visual snapshot is needed',
        },
      },
      required: ['reason'],
    },
  },
  {
    name: 'done',
    description: 'Call this when the task is fully completed or when you need to answer the user request.',
    parameters: {
      type: 'object',
      properties: {
        summary: {
          type: 'string',
          description: 'Summary of the outcome or the answer to the user',
        },
        success: {
          type: 'boolean',
          description: 'Whether the goal was accomplished successfully',
        },
      },
      required: ['summary'],
    },
  },
  // ── Phase 3: Skill tools ────────────────────────────────────────
  {
    name: 'video_control',
    description: 'Control a video player on the current page. Use for play, pause, seeking, speed changes, or waiting for a video to end.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['play', 'pause', 'seek_to_end', 'set_rate', 'wait_for_end', 'get_info'],
          description: 'Video action to perform',
        },
        offsetSeconds: {
          type: 'number',
          description: 'For seek_to_end: seconds before the end to seek to (default 0)',
        },
        rate: {
          type: 'number',
          description: 'For set_rate: playback speed (e.g. 1.5, 2.0). Range 0.0625–16.',
        },
        timeoutMs: {
          type: 'number',
          description: 'For wait_for_end: max milliseconds to wait (default 30000)',
        },
        elementId: {
          type: 'string',
          description: 'Optional: data-tp-id of a specific video element. If omitted, uses the largest visible video.',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'form_fill',
    description: 'Automatically scan and fill a form on the current page using the user profile. Handles text fields, dropdowns, checkboxes and radio buttons.',
    parameters: {
      type: 'object',
      properties: {
        autoSubmit: {
          type: 'boolean',
          description: 'Whether to click the submit button after filling (requires user confirmation)',
        },
      },
      required: [],
    },
  },
  {
    name: 'quiz_answer',
    description: 'Scan the current page for quiz questions and answer them using the AI. Supports single-choice, multi-choice, and free-text questions.',
    parameters: {
      type: 'object',
      properties: {
        advanceAfter: {
          type: 'boolean',
          description: 'Whether to click the Next/Submit button after answering (default true)',
        },
        useScreenshot: {
          type: 'boolean',
          description: 'Whether to include a screenshot for image-based questions (requires vision-capable model)',
        },
      },
      required: [],
    },
  },
];

export function validateToolArgs(toolName: string, rawArgs: unknown): Record<string, unknown> {
  switch (toolName) {
    case 'page_click':
      return PageClickSchema.parse(rawArgs);
    case 'page_type':
      return PageTypeSchema.parse(rawArgs);
    case 'page_select':
      return PageSelectSchema.parse(rawArgs);
    case 'page_scroll':
      return PageScrollSchema.parse(rawArgs);
    case 'page_navigate':
      return PageNavigateSchema.parse(rawArgs);
    case 'page_wait':
      return PageWaitSchema.parse(rawArgs);
    case 'page_screenshot':
      return PageScreenshotSchema.parse(rawArgs);
    case 'video_control':
      return VideoControlSchema.parse(rawArgs);
    case 'done':
      return DoneSchema.parse(rawArgs);
    default:
      if (typeof rawArgs === 'object' && rawArgs !== null) {
        return rawArgs as Record<string, unknown>;
      }
      return {};
  }
}
