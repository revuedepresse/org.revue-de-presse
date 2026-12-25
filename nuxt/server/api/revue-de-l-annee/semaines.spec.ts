import { describe, expect, it } from 'vitest';
import { trimmedForList, DOMINANT_TOPICS } from './semaines-payload';
import type { WeekReview } from '../../../utils/week-review-artifact';

const topic = (name: string, engagement: number) => ({
  topic: name,
  posts: 1,
  engagement,
  handles: ['a', 'b', 'c'],
});

const review = (): WeekReview => ({
  years: [2025, 2026],
  lists: [
    {
      list: 'fr',
      weeks: [
        {
          week: 1,
          collected: 'both',
          held: [],
          only: [[], []],
          years: [
            {
              weekId: '2025-W01',
              year: 2025,
              week: 1,
              monday: '2024-12-30',
              days: 7,
              dayList: [],
              appearances: 0,
              articles: 0,
              engagement: 0,
              entries: [],
              topics: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => topic(`T${n}`, 100 - n)),
            },
            undefined,
          ],
        },
      ],
    },
    { list: 'coop-medias', weeks: [] },
  ],
});

describe('trimmedForList', () => {
  it('serves only the list that was asked for', () => {
    const payload = trimmedForList(review(), 'coop-medias');
    expect(payload.lists).toHaveLength(1);
    expect(payload.lists[0]?.list).toBe('coop-medias');
  });

  it('falls back to the first list when the one asked for is absent', () => {
    expect(trimmedForList(review(), 'nope' as never).lists[0]?.list).toBe('fr');
  });

  it('keeps the dominant themes whole, handles and all', () => {
    const topics = trimmedForList(review(), 'fr').lists[0]?.weeks[0]?.years[0]?.topics ?? [];
    expect(topics.slice(0, DOMINANT_TOPICS).every((t) => t.handles.length === 3)).toBe(true);
  });

  it('keeps every other theme as a bare score, so the other year can still be compared', () => {
    // Trimming them away outright would report a theme as absent from a year
    // that simply did not have it in its own top five.
    const topics = trimmedForList(review(), 'fr').lists[0]?.weeks[0]?.years[0]?.topics ?? [];
    expect(topics).toHaveLength(8);
    const rest = topics.slice(DOMINANT_TOPICS);
    expect(rest.every((t) => t.handles.length === 0)).toBe(true);
    expect(rest.every((t) => t.engagement > 0)).toBe(true);
  });

  it('leaves a year with nothing as nothing', () => {
    expect(trimmedForList(review(), 'fr').lists[0]?.weeks[0]?.years[1]).toBeUndefined();
  });
});
