import { describe, expect, it } from 'vitest';
import { cumulativeWalk } from './year-focus';

describe('cumulativeWalk', () => {
  // The review compares two years, so the walk is the first year alone and
  // then the two of them added up — each step holds everything the step
  // before it held, and one more year.
  it('shows the first year, then the years added up, and holds the total', () => {
    expect(cumulativeWalk([2025, 2026])).toEqual([
      { only: 2025, last: false },
      { only: undefined, last: false },
      { only: undefined, last: true },
    ]);
  });

  it('has a single year to show, then its total to hold', () => {
    expect(cumulativeWalk([2025])).toEqual([
      { only: undefined, last: false },
      { only: undefined, last: true },
    ]);
  });

  it('has nothing to walk through without years', () => {
    expect(cumulativeWalk([])).toEqual([]);
  });
});
