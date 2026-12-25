import { describe, expect, it } from 'vitest';
import { PUBLISHER_LIST_IDS } from './publisher-lists';
import type { SnapshotRecord } from './year-review';
import {
  CONSTELLATION_BOX,
  buildConstellation,
} from './year-review-constellation-artifact';

const post = (screen_name: string, text: string): SnapshotRecord => ({
  screen_name,
  reposts: 0,
  likes: 0,
  text,
  date: `${screen_name}-0`,
  publication_id: 'should-not-travel',
});

const GAZA = 'la situation à Gaza';
const TRIAL = 'le procès en appel';

const daysOf = (handles: string[], text: string) => [
  {
    day: '2026-06-15',
    records: handles.flatMap((handle) => Array.from({ length: 6 }, () => post(handle, text))),
  },
];

const input = () => ({
  years: [2025, 2026] as [number, number],
  days: {
    fr: { 2025: daysOf(['a', 'b'], GAZA), 2026: daysOf(['a', 'b', 'c'], GAZA) },
    'coop-medias': { 2025: daysOf(['d'], TRIAL), 2026: daysOf(['d'], TRIAL) },
    'fr-coop-medias': { 2025: [], 2026: [] },
  },
});

describe('buildConstellation', () => {
  it('carries one entry per list, in registry order', () => {
    expect(buildConstellation(input()).lists.map((l) => l.list)).toEqual(PUBLISHER_LIST_IDS);
  });

  it('marks a list uncollected rather than omitting it', () => {
    const combined = buildConstellation(input()).lists.find(
      (l) => l.list === 'fr-coop-medias',
    );
    expect(combined?.collected).toBe(false);
    expect(combined?.placed).toEqual([]);
  });

  it('marks a list with media as collected', () => {
    expect(buildConstellation(input()).lists.find((l) => l.list === 'fr')?.collected).toBe(true);
  });

  it('shares one placed set across both years', () => {
    const fr = buildConstellation(input()).lists.find((l) => l.list === 'fr');
    const placed = new Set(fr?.placed.map((p) => p.handle));
    for (const year of fr?.years ?? []) {
      expect(year.nodes.every((node) => placed.has(node.handle))).toBe(true);
    }
  });

  it('places the union of both years, so a medium seen once still has a seat', () => {
    const fr = buildConstellation(input()).lists.find((l) => l.list === 'fr');
    // 'c' publishes in 2026 only.
    expect(fr?.placed.map((p) => p.handle).sort()).toEqual(['a', 'b', 'c']);
    expect(fr?.years[0]?.nodes.map((n) => n.handle).sort()).toEqual(['a', 'b']);
  });

  it('names both years in order', () => {
    expect(buildConstellation(input()).years).toEqual([2025, 2026]);
  });

  it('ships no post text and no publication id', () => {
    const serialised = JSON.stringify(buildConstellation(input()));
    expect(serialised).not.toContain('publication_id');
    expect(serialised).not.toContain('should-not-travel');
    expect(serialised).not.toContain('Gaza');
  });

  it('carries the box the layout was solved in', () => {
    const fr = buildConstellation(input()).lists.find((l) => l.list === 'fr');
    expect(fr?.width).toBe(CONSTELLATION_BOX.width);
    expect(fr?.height).toBe(CONSTELLATION_BOX.height);
  });

  it('counts a medium\u2019s appearances per year', () => {
    const fr = buildConstellation(input()).lists.find((l) => l.list === 'fr');
    expect(fr?.years[1]?.nodes.find((n) => n.handle === 'c')?.appearances).toBe(1);
  });
});
