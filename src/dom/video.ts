/**
 * Content-side video DOM utilities.
 * Runs inside the content script — no chrome.* API access except what
 * the content script context provides.
 */

export interface VideoInfo {
  elementId: string;          // data-tp-id
  src: string;
  currentTime: number;
  duration: number;
  paused: boolean;
  playbackRate: number;
  isLive: boolean;            // duration === Infinity
  width: number;
  height: number;
}

export interface VideoActionResult {
  ok: boolean;
  message: string;
  info?: VideoInfo;
}

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------

/** Assign / retrieve the stable data-tp-id for an element */
let _videoIdCounter = 0;
function ensureId(el: HTMLElement): string {
  if (!el.dataset.tpId) {
    el.dataset.tpId = `v-${++_videoIdCounter}`;
  }
  return el.dataset.tpId;
}

function videoInfo(v: HTMLVideoElement): VideoInfo {
  return {
    elementId: ensureId(v),
    src: v.currentSrc || v.src,
    currentTime: v.currentTime,
    duration: v.duration,
    paused: v.paused,
    playbackRate: v.playbackRate,
    isLive: !isFinite(v.duration),
    width: v.videoWidth,
    height: v.videoHeight,
  };
}

// ------------------------------------------------------------------
// Find the "main" video on a page
// ------------------------------------------------------------------

/**
 * Returns the largest visible <video> in the document (area heuristic).
 * Falls back to the first <video> if none is visible.
 */
export function findMainVideo(): HTMLVideoElement | null {
  const candidates = Array.from(document.querySelectorAll('video')) as HTMLVideoElement[];
  if (candidates.length === 0) return null;

  let best: HTMLVideoElement | null = null;
  let bestArea = -1;

  for (const v of candidates) {
    const rect = v.getBoundingClientRect();
    // Skip completely hidden
    if (rect.width === 0 && rect.height === 0) continue;
    const area = rect.width * rect.height;
    if (area > bestArea) {
      bestArea = area;
      best = v;
    }
  }

  return best ?? candidates[0];
}

// ------------------------------------------------------------------
// Video actions
// ------------------------------------------------------------------

export function getVideoInfo(elementId?: string): VideoActionResult {
  const v = elementId
    ? (document.querySelector(`[data-tp-id="${elementId}"]`) as HTMLVideoElement | null)
    : findMainVideo();

  if (!v || v.tagName !== 'VIDEO') {
    return { ok: false, message: 'No video element found on page.' };
  }
  return { ok: true, message: 'Video found.', info: videoInfo(v) };
}

export function videoPlay(elementId?: string): VideoActionResult {
  const v = elementId
    ? (document.querySelector(`[data-tp-id="${elementId}"]`) as HTMLVideoElement | null)
    : findMainVideo();
  if (!v || v.tagName !== 'VIDEO') return { ok: false, message: 'No video found.' };

  v.play().catch(() => {/* ignore autoplay block — user will interact */});
  return { ok: true, message: 'Play triggered.', info: videoInfo(v) };
}

export function videoPause(elementId?: string): VideoActionResult {
  const v = elementId
    ? (document.querySelector(`[data-tp-id="${elementId}"]`) as HTMLVideoElement | null)
    : findMainVideo();
  if (!v || v.tagName !== 'VIDEO') return { ok: false, message: 'No video found.' };

  v.pause();
  return { ok: true, message: 'Paused.', info: videoInfo(v) };
}

export function videoSeekToEnd(offsetSeconds = 0, elementId?: string): VideoActionResult {
  const v = elementId
    ? (document.querySelector(`[data-tp-id="${elementId}"]`) as HTMLVideoElement | null)
    : findMainVideo();
  if (!v || v.tagName !== 'VIDEO') return { ok: false, message: 'No video found.' };

  if (!isFinite(v.duration)) {
    return {
      ok: false,
      message: 'Video is a live stream — cannot seek to end.',
      info: videoInfo(v),
    };
  }
  const target = Math.max(0, v.duration - offsetSeconds);
  v.currentTime = target;
  return { ok: true, message: `Seeked to ${target.toFixed(1)}s (${offsetSeconds}s before end).`, info: videoInfo(v) };
}

export function videoSetRate(rate: number, elementId?: string): VideoActionResult {
  const v = elementId
    ? (document.querySelector(`[data-tp-id="${elementId}"]`) as HTMLVideoElement | null)
    : findMainVideo();
  if (!v || v.tagName !== 'VIDEO') return { ok: false, message: 'No video found.' };

  // Browsers clamp to [0.0625, 16] — mirror that constraint
  const clamped = Math.min(16, Math.max(0.0625, rate));
  v.playbackRate = clamped;
  return { ok: true, message: `Playback rate set to ${clamped}x.`, info: videoInfo(v) };
}

/**
 * Wait for the video's `ended` event (resolves the Promise) or times out.
 * Returns a serialisable result suitable for IPC.
 */
export function waitForVideoEnd(
  timeoutMs = 30_000,
  elementId?: string,
): Promise<VideoActionResult> {
  const v = elementId
    ? (document.querySelector(`[data-tp-id="${elementId}"]`) as HTMLVideoElement | null)
    : findMainVideo();
  if (!v || v.tagName !== 'VIDEO') {
    return Promise.resolve({ ok: false, message: 'No video found.' });
  }
  if (v.ended) {
    return Promise.resolve({ ok: true, message: 'Video already ended.', info: videoInfo(v) });
  }

  return new Promise(resolve => {
    const timer = setTimeout(() => {
      v.removeEventListener('ended', handler);
      resolve({ ok: false, message: `Timed out after ${timeoutMs}ms waiting for video to end.`, info: videoInfo(v) });
    }, timeoutMs);

    function handler() {
      clearTimeout(timer);
      resolve({ ok: true, message: 'Video ended.', info: videoInfo(v!) });
    }
    v.addEventListener('ended', handler, { once: true });
  });
}

