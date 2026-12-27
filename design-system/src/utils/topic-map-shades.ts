// How deep a keyword's green is, and by which measure.
//
// Size already says one thing — the radius is the volume the year on screen
// carried. The shade says the measure the reader asked for, so the two can
// disagree: a keyword three titles repeated all year is a wide dot in a pale
// green, and one twenty titles each said once is a smaller dot in a deep one.

export type Measure = 'volume' | 'carriers';

// Five steps: enough for a reader to rank two dots side by side, few enough
// that each step is a difference the eye can hold.
export const SHADES = 5;

export type Weighed = { id: number; articles: number; carriers?: number };

const weightOf = (dot: Weighed, measure: Measure): number =>
  measure === 'carriers' ? (dot.carriers ?? 0) : dot.articles;

export const shadeOf = (dot: Weighed, among: Weighed[], measure: Measure): number => {
  const weights = among.map((one) => weightOf(one, measure));
  const most = Math.max(...weights, 0);
  const least = Math.min(...weights, most);
  if (most === least) return SHADES - 1;

  const over = (weightOf(dot, measure) - least) / (most - least);
  return Math.min(SHADES - 1, Math.max(0, Math.round(over * (SHADES - 1))));
};
