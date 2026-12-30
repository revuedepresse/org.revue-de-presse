export const HOLD_TOP_MS = 1_000;
export const SCROLL_MS = 40_000;
export const HOLD_END_MS = 1_800;
export const CHOREO_TOTAL_MS = HOLD_TOP_MS + SCROLL_MS + HOLD_END_MS; // 42_800
const TICK_MS = 16;

export const SCROLL_SPEED_PX_PER_SEC = 140;
export const MIN_SCROLL_MS = 6_000;
export const MS_PER_POST = 3_440;
export const MAX_SCROLL_MS = SCROLL_MS;

export function scrollMsFor(targetY: number, itemsShown = 1): number {
  const byDistance = (Math.max(0, targetY) / SCROLL_SPEED_PX_PER_SEC) * 1000;
  const byReading = Math.max(1, itemsShown) * MS_PER_POST;

  return Math.min(MAX_SCROLL_MS, Math.max(MIN_SCROLL_MS, byDistance, byReading));
}

export function totalMsFor(targetY: number, itemsShown = 1): number {
  return HOLD_TOP_MS + scrollMsFor(targetY, itemsShown) + HOLD_END_MS;
}

export interface ChoreoStep {
  atMs: number;
  scrollY: number;
}

export function buildSteps(targetY: number, itemsShown = 1): ChoreoStep[] {
  const scrollMs = scrollMsFor(targetY, itemsShown);
  const steps: ChoreoStep[] = [{ atMs: 0, scrollY: 0 }];
  steps.push({ atMs: HOLD_TOP_MS, scrollY: 0 });
  for (let t = TICK_MS; t < scrollMs; t += TICK_MS) {
    steps.push({
      atMs: HOLD_TOP_MS + t,
      scrollY: Math.round((t / scrollMs) * targetY * 1000) / 1000,
    });
  }
  steps.push({ atMs: HOLD_TOP_MS + scrollMs, scrollY: targetY });
  steps.push({ atMs: totalMsFor(targetY, itemsShown), scrollY: targetY });
  return steps;
}

export const CAPTURE_HEADROOM_PX = 28;

export const CAPTURE_FOOTROOM_PX = 24;

export interface ScrollTargetInput {
  lastItemBottom: number;
  viewportHeight: number;
  bottomOverlayHeight: number;
}

export function scrollTargetFor(input: ScrollTargetInput): number {
  const target =
    input.lastItemBottom -
    input.viewportHeight +
    input.bottomOverlayHeight +
    CAPTURE_FOOTROOM_PX;

  return Math.max(0, Math.round(target * 1000) / 1000);
}
