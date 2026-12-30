// The layout contract and the domain constants every adapter must honour.

export type ForceNode = {
  id: string;
  x: number;
  y: number;
  // Where the projection put it; the spring that outlasts every other force.
  homeX: number;
  homeY: number;
  r: number;
  // True while a reader is holding it: no force moves it.
  held?: boolean;
  // Where a reader left it, if they left it somewhere.
  pinned?: boolean;
};

export type ForceLink = { a: string; b: string };

export type Frame = { width: number; height: number };

export const SETTLING = 5000;

const clamp = (value: number, low: number, high: number): number =>
  Math.min(Math.max(value, low), high);

const RISE = 0.12;

const smooth = (edge: number, value: number): number => {
  const at = clamp(value / edge, 0, 1);
  return at * at * (3 - 2 * at);
};

// Time-based, so a 60Hz and a 120Hz screen settle over the same duration.
export const heatAt = (elapsed: number, over: number = SETTLING): number => {
  if (!(over > 0)) return 0;
  const at = elapsed / over;
  if (at <= 0 || at >= 1) return 0;
  const fade = (1 - at) * (1 - at);
  return smooth(RISE, at) * fade;
};

export interface LayoutEngine {
  step(
    nodes: ForceNode[],
    links: ForceLink[],
    heat: number,
    frame?: Frame,
    breathing?: number,
  ): void;
  settle(
    nodes: ForceNode[],
    links: ForceLink[],
    ticks: number,
    frame?: Frame,
    breathing?: number,
  ): void;
}
