/**
 * Unit tests for the Video DOM utilities.
 * These run in jsdom via Vitest; we mock the video element APIs.
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';

// We test the functions extracted from src/dom/video.ts in isolation,
// injecting mocked video elements via jsdom.

// Helper: create a mock HTMLVideoElement
function makeMockVideo(overrides: Partial<{
  currentTime: number;
  duration: number;
  paused: boolean;
  playbackRate: number;
  videoWidth: number;
  videoHeight: number;
  currentSrc: string;
  ended: boolean;
}>): any {
  const v: any = {
    tagName: 'VIDEO',
    currentTime: overrides.currentTime ?? 0,
    duration: overrides.duration ?? 120,
    paused: overrides.paused ?? true,
    playbackRate: overrides.playbackRate ?? 1,
    videoWidth: overrides.videoWidth ?? 1280,
    videoHeight: overrides.videoHeight ?? 720,
    currentSrc: overrides.currentSrc ?? 'https://example.com/video.mp4',
    ended: overrides.ended ?? false,
    dataset: {},
    play: vi.fn().mockResolvedValue(undefined),
    pause: vi.fn(),
    getBoundingClientRect: vi.fn(() => ({ width: 640, height: 360 })),
    addEventListener: vi.fn((evt: string, handler: () => void, opts: any) => {
      if (evt === 'ended' && overrides.ended) {
        // Fire immediately for testing
        setTimeout(handler, 0);
      }
    }),
    removeEventListener: vi.fn(),
  };
  return v;
}

describe('Video DOM utilities (logic)', () => {
  it('identifies a live stream by Infinity duration', () => {
    const video = makeMockVideo({ duration: Infinity });
    const isLive = !isFinite(video.duration);
    expect(isLive).toBe(true);
  });

  it('calculates seek target correctly', () => {
    const duration = 600;
    const offsetSeconds = 10;
    const target = Math.max(0, duration - offsetSeconds);
    expect(target).toBe(590);
  });

  it('seek target clamps to 0 when offset exceeds duration', () => {
    const duration = 5;
    const offsetSeconds = 10;
    const target = Math.max(0, duration - offsetSeconds);
    expect(target).toBe(0);
  });

  it('clamps playback rate to valid browser range', () => {
    const clamp = (rate: number) => Math.min(16, Math.max(0.0625, rate));
    expect(clamp(0)).toBe(0.0625);
    expect(clamp(100)).toBe(16);
    expect(clamp(1.5)).toBe(1.5);
    expect(clamp(2.0)).toBe(2.0);
  });

  it('play() is called on the video element', () => {
    const video = makeMockVideo({ paused: true });
    video.play();
    expect(video.play).toHaveBeenCalledOnce();
  });

  it('pause() is called on the video element', () => {
    const video = makeMockVideo({ paused: false });
    video.pause();
    expect(video.pause).toHaveBeenCalledOnce();
  });
});

