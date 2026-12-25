import { describe, expect, it } from 'vitest';
import type { SnapshotRecord } from './year-review';
import type { TopicProfile } from './year-review-constellation';
import {
  MIN_CLASSIFIED_POSTS,
  SIMILARITY_THRESHOLD,
  cosine,
  edgesOf,
  profilesFor,
} from './year-review-constellation';

const post = (screen_name: string, text: string): SnapshotRecord => ({
  screen_name,
  reposts: 0,
  likes: 0,
  text,
  date: `${screen_name}-0`,
});

// 'gaza' and 'proces' are both real keywords in the shipped config.
const GAZA = 'la situation à Gaza';
const BOTH = 'le procès sur Gaza';

const dayOf = (day: string, records: SnapshotRecord[]) => ({ day, records });

const repeated = (handle: string, text: string, times: number) =>
  dayOf(
    '2026-06-15',
    Array.from({ length: times }, () => post(handle, text)),
  );

describe('profilesFor', () => {
  it('counts a post once per topic it matches', () => {
    const profiles = profilesFor([repeated('a', BOTH, MIN_CLASSIFIED_POSTS)]);
    const profile = profiles.get('a');
    const total = Object.values(profile ?? {}).reduce((sum, n) => sum + n, 0);
    expect(total).toBeGreaterThan(MIN_CLASSIFIED_POSTS);
  });

  it('restricts to the shared window', () => {
    const outside = Array.from({ length: 20 }, () => post('a', GAZA));
    expect(profilesFor([dayOf('2026-01-15', outside)]).size).toBe(0);
    expect(profilesFor([dayOf('2026-12-19', outside)]).size).toBe(0);
    expect(profilesFor([dayOf('2026-03-04', outside)]).size).toBe(1);
    expect(profilesFor([dayOf('2026-12-18', outside)]).size).toBe(1);
  });

  it('drops a medium under five classified posts', () => {
    const days = [
      repeated('quiet', GAZA, MIN_CLASSIFIED_POSTS - 1),
      repeated('loud', GAZA, MIN_CLASSIFIED_POSTS + 1),
    ];
    expect([...profilesFor(days).keys()]).toEqual(['loud']);
  });

  it('ignores a record with no text at all', () => {
    const records: SnapshotRecord[] = Array.from({ length: 20 }, (_, i) => ({
      screen_name: 'a',
      likes: 0,
      reposts: 0,
      date: `d${i}`,
    }));
    expect(profilesFor([dayOf('2026-06-15', records)]).size).toBe(0);
  });

  it('yields nothing for a list and year with no posts', () => {
    expect(profilesFor([]).size).toBe(0);
  });
});

describe('cosine', () => {
  it('scores identical profiles at 1 and disjoint ones at 0', () => {
    expect(cosine({ a: 3 }, { a: 7 })).toBe(1);
    expect(cosine({ a: 1 }, { b: 1 })).toBe(0);
  });

  it('scores an empty profile at 0 rather than NaN', () => {
    expect(cosine({}, { a: 1 })).toBe(0);
    expect(cosine({}, {})).toBe(0);
  });

  it('is symmetric', () => {
    expect(cosine({ a: 2, b: 1 }, { a: 1, b: 3 })).toBeCloseTo(cosine({ a: 1, b: 3 }, { a: 2, b: 1 }));
  });
});

describe('edgesOf', () => {
  const profiles = new Map<string, TopicProfile>([
    ['a', { x: 1 }],
    ['b', { x: 1 }],
    ['c', { y: 1 }],
  ]);

  it('draws an edge only at or above the threshold', () => {
    expect(edgesOf(profiles).map((e) => [e.a, e.b])).toEqual([['a', 'b']]);
    expect(SIMILARITY_THRESHOLD).toBe(0.8);
  });

  it('includes a pair exactly at the threshold', () => {
    const pair = new Map<string, TopicProfile>([
      ['a', { x: 1 }],
      ['b', { x: 1 }],
    ]);
    expect(edgesOf(pair, 1)).toHaveLength(1);
  });

  it('yields each pair once and never a self-edge', () => {
    const all = edgesOf(profiles, 0);
    expect(all).toHaveLength(3);
    expect(all.every((e) => e.a !== e.b)).toBe(true);
  });

  it('yields nothing for an empty profile set', () => {
    expect(edgesOf(new Map())).toEqual([]);
  });
});
