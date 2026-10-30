/**
 * Video Skill — background-side orchestration.
 *
 * Receives high-level video commands from the planner and translates them
 * into content-script IPC calls.  All DOM work happens in src/dom/video.ts
 * which is injected into the page via the content script.
 */

import type { IPCMessage, IPCResponse } from '@/types/ipc';

// ----------------------------------------------------------------
// IPC helpers
// ----------------------------------------------------------------

async function sendToContent(tabId: number, msg: IPCMessage): Promise<IPCResponse> {
  return (await chrome.tabs.sendMessage(tabId, msg)) as IPCResponse;
}

// ----------------------------------------------------------------
// Public API (called from orchestrator when planner uses video_* tools)
// ----------------------------------------------------------------

export async function videoGetInfo(tabId: number, elementId?: string): Promise<IPCResponse> {
  return sendToContent(tabId, { type: 'content.video.info', elementId });
}

export async function videoPlay(tabId: number, elementId?: string): Promise<IPCResponse> {
  return sendToContent(tabId, { type: 'content.video.play', elementId });
}

export async function videoPause(tabId: number, elementId?: string): Promise<IPCResponse> {
  return sendToContent(tabId, { type: 'content.video.pause', elementId });
}

/**
 * Seek the video to (duration - offsetSeconds).
 * @param offsetSeconds  Seconds before the end to seek to (default 0 = very end).
 */
export async function videoSeekToEnd(
  tabId: number,
  offsetSeconds = 0,
  elementId?: string,
): Promise<IPCResponse> {
  return sendToContent(tabId, { type: 'content.video.seekToEnd', offsetSeconds, elementId });
}

export async function videoSetRate(
  tabId: number,
  rate: number,
  elementId?: string,
): Promise<IPCResponse> {
  return sendToContent(tabId, { type: 'content.video.setRate', rate, elementId });
}

/**
 * Wait for the video's `ended` event, then return.
 * Content script resolves the Promise, so this may take a while.
 */
export async function videoWaitForEnd(
  tabId: number,
  timeoutMs = 30_000,
  elementId?: string,
): Promise<IPCResponse> {
  return sendToContent(tabId, { type: 'content.video.waitForEnd', timeoutMs, elementId });
}

