// Chart geometry, computed once when the aggregates are written.
//
// The routes are prerendered and the aggregates are static, so nothing about a
// chart changes at runtime: by the time the JSON exists, every coordinate is
// already determined. Emitting them here is what lets the design-system
// component be markup over numbers that are already coordinates — it imports
// no library, keeps the design system's zero-dependency property literally
// true, and sends no chart code to the browser at all.
//
// d3-scale and d3-shape are devDependencies for exactly this reason: they run
// at build time and ship nothing. Only the maths modules are used; d3-selection
// and d3-transition are D3's DOM layer and have no business here.

import { scaleBand, scaleLinear } from 'd3-scale';
import { line } from 'd3-shape';
import type { OutletMovement } from './year-review-comparison';

export type AxisTick = { value: number; position: number; label: string };

export type Bar = {
  label: string;
  value: number;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type BarChartGeometry = {
  width: number;
  height: number;
  bars: Bar[];
  ticks: AxisTick[];
};

export type LineSeries = { label: string; path: string };

export type LineChartGeometry = {
  width: number;
  height: number;
  series: LineSeries[];
  ticks: AxisTick[];
};

// Two decimals is plenty for a coordinate and keeps the committed JSON stable:
// a regenerated aggregate then diffs where the data moved, not where a float
// wobbled in its fifteenth place.
const round = (n: number): number =>
  Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;

// A zero or absent maximum has to be caught before it reaches a scale: a
// domain of [0, 0] maps everything to NaN, which reaches the page as an SVG
// attribute no browser can draw and no test would notice.
const safeMax = (values: number[]): number => {
  const max = values.reduce((m, n) => (Number.isFinite(n) && n > m ? n : m), 0);
  return max > 0 ? max : 0;
};

const ticksFor = (max: number, height: number, count = 4): AxisTick[] => {
  if (max <= 0) return [{ value: 0, position: round(height), label: '0' }];
  const scale = scaleLinear().domain([0, max]).range([height, 0]);
  return scale.ticks(count).map((value) => ({
    value,
    position: round(scale(value)),
    label: String(value),
  }));
};

export const barChartGeometry = (opts: {
  points: { label: string; value: number }[];
  width: number;
  height: number;
}): BarChartGeometry => {
  const { points, width, height } = opts;
  if (points.length === 0) {
    return { width, height, bars: [], ticks: ticksFor(0, height) };
  }

  const max = safeMax(points.map((p) => p.value));
  const x = scaleBand<string>()
    .domain(points.map((_, i) => String(i)))
    .range([0, width])
    .padding(0.2);
  const bandwidth = x.bandwidth();

  const bars: Bar[] = points.map((point, i) => {
    const value = Number.isFinite(point.value) ? point.value : 0;
    const barHeight = max > 0 ? (value / max) * height : 0;
    return {
      label: point.label,
      value,
      x: round(x(String(i)) ?? 0),
      y: round(height - barHeight),
      width: round(bandwidth),
      height: round(barHeight),
    };
  });

  return { width, height, bars, ticks: ticksFor(max, height) };
};

export const lineChartGeometry = (opts: {
  series: { label: string; values: number[] }[];
  width: number;
  height: number;
}): LineChartGeometry => {
  const { series, width, height } = opts;
  if (series.length === 0) {
    return { width, height, series: [], ticks: ticksFor(0, height) };
  }

  const max = safeMax(series.flatMap((s) => s.values));
  const longest = series.reduce((n, s) => Math.max(n, s.values.length), 0);
  // A single point has no span to divide by; put it at the left edge rather
  // than at NaN.
  const stepCount = Math.max(longest - 1, 1);

  const toPath = line<number>()
    .x((_, i) => round((i / stepCount) * width))
    .y((value) => round(max > 0 ? height - (value / max) * height : height));

  return {
    width,
    height,
    series: series.map((s) => ({ label: s.label, path: toPath(s.values) ?? '' })),
    ticks: ticksFor(max, height),
  };
};

// ---------------------------------------------------------------------------
// The slopegraph: one year's rank against the next, per outlet.
//
// Rank is ordinal and shared — 1 is 1 in either year — so both spines are read
// off one axis. That is what makes the crossings mean something: a line's slope
// is the movement, and the whole figure's tangle is the year's churn.
//
// An outlet that entered or left gets one endpoint and no line. Drawing it to
// the rank it did not hold would read as a movement between two ranks, which
// is precisely the thing that did not happen.

export type SlopeEndpoint = { rank: number; x: number; y: number };

export type SlopeLine = {
  label: string;
  status: OutletMovement['status'];
  // Only for an outlet present in both years: the sign of its movement, which
  // is what the figure colours by.
  direction?: 'climbed' | 'fell' | 'flat';
  movement?: number;
  before?: SlopeEndpoint;
  after?: SlopeEndpoint;
};

export type SlopegraphGeometry = {
  width: number;
  height: number;
  lines: SlopeLine[];
  // The deepest rank either year reaches, and so the axis both are drawn on.
  maxRank: number;
};

const directionOf = (movement: number): SlopeLine['direction'] =>
  movement > 0 ? 'climbed' : movement < 0 ? 'fell' : 'flat';

export const slopegraphGeometry = (opts: {
  movements: OutletMovement[];
  width: number;
  height: number;
}): SlopegraphGeometry => {
  const { movements, width, height } = opts;

  const ranks = movements.flatMap((m) =>
    [m.rankBefore, m.rankAfter].filter((r): r is number => typeof r === 'number'),
  );
  const maxRank = ranks.reduce((m, r) => (r > m ? r : m), 0);
  if (maxRank === 0) return { width, height, lines: [], maxRank: 0 };

  // One rank is one position, not a span to divide by: a grid of a single rank
  // sits at the top rather than at NaN.
  const span = Math.max(maxRank - 1, 1);
  const yOf = (rank: number): number => round(((rank - 1) / span) * height);

  const lines: SlopeLine[] = movements.map((movement) => {
    const line: SlopeLine = { label: movement.handle, status: movement.status };
    if (movement.rankBefore !== undefined) {
      line.before = { rank: movement.rankBefore, x: 0, y: yOf(movement.rankBefore) };
    }
    if (movement.rankAfter !== undefined) {
      line.after = { rank: movement.rankAfter, x: round(width), y: yOf(movement.rankAfter) };
    }
    if (movement.movement !== undefined) {
      line.movement = movement.movement;
      line.direction = directionOf(movement.movement);
    }
    return line;
  });

  return { width, height, lines, maxRank };
};
