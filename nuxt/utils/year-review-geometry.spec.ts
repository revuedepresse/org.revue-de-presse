import { describe, expect, it } from 'vitest';
import { barChartGeometry, lineChartGeometry, slopegraphGeometry, sparklineGeometry } from './year-review-geometry';
import type { OutletMovement } from './year-review-comparison';

describe('barChartGeometry', () => {
  it('maps the largest value to the full height and keeps bars inside the box', () => {
    const g = barChartGeometry({
      points: [
        { label: 'a', value: 10 },
        { label: 'b', value: 5 },
      ],
      width: 100,
      height: 50,
    });
    expect(g.bars).toHaveLength(2);
    expect(g.bars[0]!.height).toBe(50);
    expect(g.bars[1]!.height).toBe(25);
    g.bars.forEach((b) => {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(100);
      expect(b.y + b.height).toBeLessThanOrEqual(50);
    });
  });

  it('emits ticks a component can render without computing anything', () => {
    const g = barChartGeometry({ points: [{ label: 'a', value: 10 }], width: 100, height: 50 });
    expect(g.ticks.length).toBeGreaterThan(0);
    g.ticks.forEach((t) => {
      expect(typeof t.label).toBe('string');
      expect(Number.isFinite(t.position)).toBe(true);
    });
  });

  it('survives an all-zero series without dividing by zero', () => {
    const g = barChartGeometry({ points: [{ label: 'a', value: 0 }], width: 100, height: 50 });
    expect(g.bars[0]!.height).toBe(0);
    expect(JSON.stringify(g)).not.toMatch(/NaN|Infinity/);
  });

  it('survives an empty series', () => {
    expect(barChartGeometry({ points: [], width: 100, height: 50 }).bars).toEqual([]);
  });

  it('rounds coordinates, so a regenerated chart diffs only where data moved', () => {
    const g = barChartGeometry({
      points: [
        { label: 'a', value: 7 },
        { label: 'b', value: 3 },
        { label: 'c', value: 1 },
      ],
      width: 100,
      height: 50,
    });
    const decimals = (n: number) => (String(n).split('.')[1] ?? '').length;
    g.bars.forEach((b) => {
      expect(decimals(b.x)).toBeLessThanOrEqual(2);
      expect(decimals(b.height)).toBeLessThanOrEqual(2);
    });
  });
});

describe('lineChartGeometry', () => {
  it('emits one SVG path per line series', () => {
    const g = lineChartGeometry({
      series: [{ label: 'x', values: [1, 2, 3] }],
      width: 90,
      height: 30,
    });
    expect(g.series).toHaveLength(1);
    expect(g.series[0]!.path).toMatch(/^M/);
    expect(JSON.stringify(g)).not.toMatch(/NaN|Infinity/);
  });

  it('survives a series of all zeros and an empty one', () => {
    const zero = lineChartGeometry({
      series: [{ label: 'x', values: [0, 0] }],
      width: 90,
      height: 30,
    });
    expect(JSON.stringify(zero)).not.toMatch(/NaN|Infinity/);
    expect(lineChartGeometry({ series: [], width: 90, height: 30 }).series).toEqual([]);
  });
});

describe('slopegraph geometry', () => {
  // Ranks 1..4 across the two years, one of each kind of movement.
  const movements: OutletMovement[] = [
    { handle: 'a', rankBefore: 1, rankAfter: 3, movement: -2, status: 'held' },
    { handle: 'b', rankBefore: 4, rankAfter: 1, movement: 3, status: 'held' },
    { handle: 'c', rankBefore: 2, rankAfter: 2, movement: 0, status: 'held' },
    { handle: 'd', rankAfter: 4, status: 'entered' },
    { handle: 'e', rankBefore: 3, status: 'left' },
  ];

  it('puts rank 1 at the top and the last rank at the bottom', () => {
    const { lines, maxRank } = slopegraphGeometry({ movements, width: 100, height: 50 });

    expect(maxRank).toBe(4);
    const a = lines.find((line) => line.label === 'a');
    expect(a?.before).toEqual({ rank: 1, x: 0, y: 0 });
    expect(a?.after).toEqual({ rank: 3, x: 100, y: 33.33 });
    const b = lines.find((line) => line.label === 'b');
    expect(b?.before).toEqual({ rank: 4, x: 0, y: 50 });
    expect(b?.after).toEqual({ rank: 1, x: 100, y: 0 });
  });

  it('scales both years against one rank axis', () => {
    // 'c' held rank 2 in both years, so its line is flat — which is only true
    // if the two spines share a scale.
    const { lines } = slopegraphGeometry({ movements, width: 100, height: 50 });
    const c = lines.find((line) => line.label === 'c');

    expect(c?.before?.y).toBe(c?.after?.y);
    expect(c?.direction).toBe('flat');
  });

  it('names the direction a held outlet moved in', () => {
    const { lines } = slopegraphGeometry({ movements, width: 100, height: 50 });

    expect(lines.find((line) => line.label === 'a')?.direction).toBe('fell');
    expect(lines.find((line) => line.label === 'b')?.direction).toBe('climbed');
  });

  it('gives an outlet that entered or left a single endpoint', () => {
    // A line drawn to a rank the outlet never held would invent a movement.
    const { lines } = slopegraphGeometry({ movements, width: 100, height: 50 });

    const entered = lines.find((line) => line.label === 'd');
    expect(entered?.before).toBeUndefined();
    expect(entered?.after).toEqual({ rank: 4, x: 100, y: 50 });
    expect(entered?.direction).toBeUndefined();

    const left = lines.find((line) => line.label === 'e');
    expect(left?.after).toBeUndefined();
    expect(left?.before).toEqual({ rank: 3, x: 0, y: 33.33 });
  });

  it('draws a single shared rank without dividing by zero', () => {
    const { lines, maxRank } = slopegraphGeometry({
      movements: [{ handle: 'only', rankBefore: 1, rankAfter: 1, movement: 0, status: 'held' }],
      width: 100,
      height: 50,
    });

    expect(maxRank).toBe(1);
    expect(lines[0]?.before?.y).toBe(0);
    expect(lines[0]?.after?.y).toBe(0);
  });

  it('has no lines and no rank axis when nothing was collected', () => {
    const empty = slopegraphGeometry({ movements: [], width: 100, height: 50 });

    expect(empty.lines).toEqual([]);
    expect(empty.maxRank).toBe(0);
  });
});

describe('sparkline geometry', () => {
  it('draws a point per value, the last at the right edge', () => {
    const { path } = sparklineGeometry({ values: [0, 5, 10], max: 10, width: 60, height: 10 });

    // Three values over two steps: x = 0, 30, 60. y is inverted, so 10 is 0.
    expect(path).toBe('M0,10L30,5L60,0');
  });

  it('scales every row against one shared maximum, not its own', () => {
    // A row's height has to mean the same thing in every row, or a quiet
    // outlet's sparkline looks exactly like the busiest one's.
    const quiet = sparklineGeometry({ values: [1, 2], max: 10, width: 10, height: 10 });

    expect(quiet.path).toBe('M0,9L10,8');
  });

  it('puts a zero series flat on the baseline rather than at NaN', () => {
    const { path } = sparklineGeometry({ values: [0, 0], max: 0, width: 10, height: 10 });

    expect(path).toBe('M0,10L10,10');
  });

  it('gives a single month a mark rather than an empty path', () => {
    const { path } = sparklineGeometry({ values: [4], max: 8, width: 10, height: 10 });

    expect(path).toBe('M0,5L10,5');
  });

  it('has no path at all when there is nothing to draw', () => {
    expect(sparklineGeometry({ values: [], max: 10, width: 10, height: 10 }).path).toBe('');
  });
});
