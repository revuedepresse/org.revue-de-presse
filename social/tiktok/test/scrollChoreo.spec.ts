import { describe, expect, it } from 'vitest';
import {
  buildSteps,
  CAPTURE_FOOTROOM_PX,
  scrollTargetFor,
  CHOREO_TOTAL_MS,
  HOLD_TOP_MS,
  SCROLL_MS,
  HOLD_END_MS,
  scrollMsFor,
  totalMsFor,
  MIN_SCROLL_MS,
  MAX_SCROLL_MS,
  MS_PER_POST,
  SCROLL_SPEED_PX_PER_SEC,
} from '../src/render/scrollChoreo.ts';

describe('buildSteps', () => {

  // Halved pace: the same column takes twice as long to cross, so a reader
  // can follow it. Each number here is twice what it was.
  it('crosses a column at half the former pace', () => {
    expect(SCROLL_SPEED_PX_PER_SEC).toBe(140);
    expect(MS_PER_POST).toBe(3_440);
    expect(MIN_SCROLL_MS).toBe(6_000);
  });

  it('gives a full column the time the halved pace asks for', () => {
    // Ten posts want 34.4s to read; a cap left at the old 20s would clamp
    // that away and the video would run exactly as fast as before.
    expect(scrollMsFor(1_000, 10)).toBe(34_400);
    expect(MAX_SCROLL_MS).toBeGreaterThanOrEqual(34_400);
  });

  it('takes twice as long over a distance as it did', () => {
    // 2800px: at 280px/s that was 10s, at 140px/s it is 20s.
    expect(scrollMsFor(2_800, 1)).toBe(20_000);
  });
  const targetY = 3000;
  const steps = buildSteps(targetY);

  it('starts at (0, 0)', () => {
    expect(steps[0]).toEqual({ atMs: 0, scrollY: 0 });
  });

  it('caps the longest day a capture can run', () => {
    expect(CHOREO_TOTAL_MS).toBe(HOLD_TOP_MS + SCROLL_MS + HOLD_END_MS);
    expect(CHOREO_TOTAL_MS).toBe(42_800);
  });

  it('ends when its own scroll is over, at scrollY = targetY', () => {
    expect(steps[steps.length - 1]?.atMs).toBe(totalMsFor(targetY));
    expect(steps[steps.length - 1]?.scrollY).toBe(targetY);
  });

  it('exits the top hold at scrollY === 0', () => {
    const exitHoldTop = steps.find((s) => s.atMs === HOLD_TOP_MS);
    expect(exitHoldTop?.scrollY).toBe(0);
  });

  it('reaches scrollY === targetY at the end of the scroll region', () => {
    const endScroll = steps.find((s) => s.atMs === HOLD_TOP_MS + scrollMsFor(targetY));
    expect(endScroll?.scrollY).toBe(targetY);
  });

  it('is monotonic non-decreasing in scrollY', () => {
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i]!.scrollY).toBeGreaterThanOrEqual(steps[i - 1]!.scrollY);
    }
  });

  it('has approximately constant velocity inside the scroll region', () => {
    const inside = steps.filter(
      (s) => s.atMs > HOLD_TOP_MS && s.atMs < HOLD_TOP_MS + scrollMsFor(targetY),
    );
    const diffs: number[] = [];
    for (let i = 1; i < inside.length; i++) {
      diffs.push(
        (inside[i]!.scrollY - inside[i - 1]!.scrollY) /
          (inside[i]!.atMs - inside[i - 1]!.atMs),
      );
    }
    const min = Math.min(...diffs);
    const max = Math.max(...diffs);
    expect(max - min).toBeLessThan(0.01);
  });
});

describe('scrollTargetFor', () => {
  it('clears the bar the page keeps pinned over its own content', () => {
    const target = scrollTargetFor({
      lastItemBottom: 9000,
      viewportHeight: 960,
      bottomOverlayHeight: 56,
    });

    expect(target).toBe(9000 - 960 + 56 + CAPTURE_FOOTROOM_PX);
  });

  it('matches the old arithmetic when nothing is pinned', () => {
    expect(
      scrollTargetFor({ lastItemBottom: 5000, viewportHeight: 960, bottomOverlayHeight: 0 }),
    ).toBe(5000 - 960 + CAPTURE_FOOTROOM_PX);
  });

  it('does not scroll a day that already fits', () => {
    expect(
      scrollTargetFor({ lastItemBottom: 400, viewportHeight: 960, bottomOverlayHeight: 56 }),
    ).toBe(0);
  });
});

describe('scroll duration follows the distance', () => {
  it('takes twice as long to travel twice as far', () => {
    expect(scrollMsFor(2000)).toBeCloseTo(2 * scrollMsFor(1000), 5);
  });

  it('gives a short page a watchable beat rather than a blink', () => {
    expect(scrollMsFor(10)).toBeGreaterThanOrEqual(MIN_SCROLL_MS);
  });

  it('never scrolls for longer than the old ceiling', () => {
    expect(scrollMsFor(1_000_000)).toBe(MAX_SCROLL_MS);
  });

  it('ends the choreography when the scroll it needed is over', () => {
    const steps = buildSteps(1200);
    const last = steps[steps.length - 1];

    expect(last.atMs).toBe(totalMsFor(1200));
    expect(last.scrollY).toBe(1200);
  });

  it('a page that needs no scrolling still holds long enough to be read', () => {
    expect(totalMsFor(0)).toBeGreaterThanOrEqual(MIN_SCROLL_MS);
  });
});

describe('every post gets time to be read', () => {
  it('gives three posts at least three seconds each', () => {
    expect(scrollMsFor(500, 3)).toBeGreaterThanOrEqual(3 * MS_PER_POST);
  });

  it('still obeys the ceiling when a day has many posts', () => {
    expect(scrollMsFor(50_000, 10)).toBe(MAX_SCROLL_MS);
  });

  it('paces a long page by distance once that exceeds the per-post floor', () => {
    expect(scrollMsFor(3000, 3)).toBeGreaterThan(scrollMsFor(500, 3));
  });
});

describe('a top-3 video should move', () => {
  const TYPICAL_SCROLL_PX = 1_500;
  const TYPICAL_POSTS = 3;

  it('runs lively rather than crawling', () => {
    expect(totalMsFor(TYPICAL_SCROLL_PX, TYPICAL_POSTS)).toBeLessThanOrEqual(18_000);
  });

  it('still leaves each post long enough to read', () => {
    expect(totalMsFor(TYPICAL_SCROLL_PX, TYPICAL_POSTS)).toBeGreaterThanOrEqual(13_000);
  });

  it('spends most of its time moving, not held still', () => {
    const moving = scrollMsFor(TYPICAL_SCROLL_PX, TYPICAL_POSTS);
    const held = totalMsFor(TYPICAL_SCROLL_PX, TYPICAL_POSTS) - moving;

    expect(moving).toBeGreaterThan(held * 1.5);
  });
});
