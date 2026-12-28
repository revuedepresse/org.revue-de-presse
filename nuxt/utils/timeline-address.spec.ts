// A week of the timeline was a place a reader could reach and never name:
// the position lived in the component, so a link to the review opened on
// its first week whatever the sender was reading, and Back left the page.

import { describe, expect, it } from 'vitest';
import { periodFromQuery, periodKeyOf } from './timeline-address';

describe('naming the period in the address', () => {
  it('names a week by the Monday it starts on', () => {
    expect(periodKeyOf({ grain: 'week', start: '2026-08-17' })).toBe('2026-08-17');
  });

  it('names a month by the month, not the day it opens', () => {
    expect(periodKeyOf({ grain: 'month', start: '2026-08-01' })).toBe('2026-08');
  });

  it('reads a week back', () => {
    expect(periodFromQuery('2026-08-17')).toBe('2026-08-17');
  });

  it('reads a month back', () => {
    expect(periodFromQuery('2026-08')).toBe('2026-08');
  });

  it('refuses anything that is not a date, so a hand-typed address opens the review', () => {
    for (const asked of ['', 'cette-semaine', '2026-13-01', '2026-08-99', undefined, ['a', 'b']]) {
      expect(periodFromQuery(asked), String(asked)).toBeUndefined();
    }
  });

  it('takes the first of a repeated parameter rather than refusing', () => {
    expect(periodFromQuery(['2026-08-17', '2026-01-05'])).toBe('2026-08-17');
  });
});
