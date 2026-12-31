import { describe, expect, it } from 'vitest';
import type { OutletMovement } from '../../year-review-comparison';
import { customChartGeometry } from '../custom/geometry';
import { d3ChartGeometry } from './geometry';

const bar = {
  points: [{ label: 'a', value: 10 }, { label: 'b', value: 5 }],
  width: 100,
  height: 50,
};
const line = {
  series: [{ label: 'x', values: [1, 2, 3] }],
  width: 90,
  height: 30,
};
const movements: OutletMovement[] = [
  { handle: 'a', rankBefore: 1, rankAfter: 3, movement: -2, status: 'held' },
  { handle: 'b', rankBefore: 4, rankAfter: 1, movement: 3, status: 'held' },
  { handle: 'c', rankBefore: 2, rankAfter: 2, movement: 0, status: 'held' },
  { handle: 'd', rankAfter: 4, status: 'entered' },
  { handle: 'e', rankBefore: 3, status: 'left' },
];
const slope = { movements, width: 100, height: 50 };
const spark = { values: [0, 5, 10], max: 10, width: 60, height: 10 };

describe('d3ChartGeometry', () => {
  it('matches the custom bar and line geometry', () => {
    expect(d3ChartGeometry.barChartGeometry(bar)).toEqual(customChartGeometry.barChartGeometry(bar));
    expect(d3ChartGeometry.lineChartGeometry(line)).toEqual(customChartGeometry.lineChartGeometry(line));
  });

  it('matches the custom slopegraph and sparkline geometry', () => {
    expect(d3ChartGeometry.slopegraphGeometry(slope)).toEqual(
      customChartGeometry.slopegraphGeometry(slope),
    );
    expect(d3ChartGeometry.sparklineGeometry(spark)).toEqual(
      customChartGeometry.sparklineGeometry(spark),
    );
  });

  it('keeps the empty, zero and single-point contracts', () => {
    const emptySpark = { values: [], max: 10, width: 60, height: 10 };
    const singleSpark = { values: [4], max: 8, width: 10, height: 10 };
    const zeroSpark = { values: [0, 0], max: 0, width: 10, height: 10 };
    const singleSlope = {
      movements: [{ handle: 'only', rankBefore: 1, rankAfter: 1, movement: 0, status: 'held' }],
      width: 100,
      height: 50,
    } satisfies typeof slope;
    expect(d3ChartGeometry.sparklineGeometry(emptySpark)).toEqual(
      customChartGeometry.sparklineGeometry(emptySpark),
    );
    expect(d3ChartGeometry.sparklineGeometry(singleSpark)).toEqual(
      customChartGeometry.sparklineGeometry(singleSpark),
    );
    expect(d3ChartGeometry.sparklineGeometry(zeroSpark)).toEqual(
      customChartGeometry.sparklineGeometry(zeroSpark),
    );
    expect(d3ChartGeometry.slopegraphGeometry(singleSlope)).toEqual(
      customChartGeometry.slopegraphGeometry(singleSlope),
    );
  });

  it('uses the actual maximum when values are fractional', () => {
    const fractionalLine = {
      series: [{ label: 'x', values: [0.25, 0.5] }],
      width: 90,
      height: 30,
    };
    const fractionalSpark = { values: [0.25, 0.5], max: 0.5, width: 60, height: 10 };
    expect(d3ChartGeometry.lineChartGeometry(fractionalLine)).toEqual(
      customChartGeometry.lineChartGeometry(fractionalLine),
    );
    expect(d3ChartGeometry.sparklineGeometry(fractionalSpark)).toEqual(
      customChartGeometry.sparklineGeometry(fractionalSpark),
    );
  });
});
