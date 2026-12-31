import { describe, expect, it } from 'vitest';

import { leadKeyForOpened, leadKeyForPeriod, buildYearReviewLeads } from './year-review-leads';

const snapshot = (
  day: string,
  posts: { handle: string; reposts: number; text: string }[],
) => ({
  day,
  posts: posts.map((p, rank) => ({
    screen_name: p.handle,
    reposts: p.reposts,
    likes: 10 - rank,
    text: p.text,
    date: `${day}T08:0${rank}:00`,
  })),
});

describe('the publication that leads an address', () => {
  it('keys a week by its grain and its Monday, and a month by its month', () => {
    expect(leadKeyForPeriod({ grain: 'semaine', key: '2026-03-02' })).toBe(
      'period:semaine:2026-03-02',
    );
    expect(leadKeyForPeriod({ grain: 'mois', key: '2026-03' })).toBe('period:mois:2026-03');
  });

  it('keys what the map has open by its kind and its name', () => {
    expect(leadKeyForOpened({ kind: 'sujet', name: 'eau' })).toBe('opened:sujet:eau');
  });

  it('names, for a single-feed list, the first publication of the week', () => {
    const leads = buildYearReviewLeads({
      list: 'us',
      snapshots: [
        snapshot('2026-03-02', [
          { handle: 'npr', reposts: 4, text: 'a first post' },
          { handle: 'nytimes', reposts: 99, text: 'a louder second' },
        ]),
      ],
    });

    expect(leads['period:semaine:2026-03-02']).toEqual({
      handle: 'npr',
      excerpt: 'a first post',
    });
  });

  it('names, where two feeds are merged, the most re-shared of the leading three', () => {
    const leads = buildYearReviewLeads({
      list: 'presse-francaise-et-medias-societaires-coop-medias',
      snapshots: [
        snapshot('2026-03-02', [
          { handle: 'first', reposts: 4, text: 'a first post' },
          { handle: 'loudest', reposts: 99, text: 'the most re-shared' },
          { handle: 'third', reposts: 7, text: 'a third post' },
          { handle: 'fourth', reposts: 500, text: 'louder, but past the three' },
        ]),
      ],
    });

    expect(leads['period:semaine:2026-03-02']).toEqual({
      handle: 'loudest',
      excerpt: 'the most re-shared',
    });
  });

  it('gathers a month from every day it holds, not from one of them', () => {
    const leads = buildYearReviewLeads({
      list: 'presse-francaise-et-medias-societaires-coop-medias',
      snapshots: [
        snapshot('2026-03-02', [{ handle: 'quiet', reposts: 2, text: 'early in the month' }]),
        snapshot('2026-03-20', [{ handle: 'loud', reposts: 80, text: 'later, and louder' }]),
      ],
    });

    expect(leads['period:mois:2026-03']?.handle).toBe('loud');
  });

  it('carries an excerpt rather than the post, so no address holds a whole text', () => {
    const long = 'a'.repeat(400);
    const leads = buildYearReviewLeads({
      list: 'us',
      snapshots: [snapshot('2026-03-02', [{ handle: 'npr', reposts: 1, text: long }])],
    });

    const excerpt = leads['period:semaine:2026-03-02']?.excerpt ?? '';
    expect(excerpt.length).toBeLessThanOrEqual(120);
    expect(excerpt.endsWith('…')).toBe(true);
  });

  it('writes no entry for a day whose posts carry no text', () => {
    const leads = buildYearReviewLeads({
      list: 'us',
      snapshots: [
        { day: '2026-03-02', posts: [{ screen_name: 'npr', reposts: 1, likes: 1, date: '2026-03-02T08:00:00' }] },
      ],
    });

    expect(leads['period:semaine:2026-03-02']).toBeUndefined();
  });
});
