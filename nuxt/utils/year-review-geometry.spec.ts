import { describe, expect, it } from 'vitest';
import { barChartGeometry, lineChartGeometry } from './year-review-geometry';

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
