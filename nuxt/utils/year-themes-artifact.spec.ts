import { describe, expect, it } from 'vitest';
import { buildYearThemes } from './year-themes-artifact';
import type { SnapshotRecord } from './year-review';

const article = (handle: string, text: string, likes: number): SnapshotRecord => ({
  screen_name: handle,
  likes,
  reposts: 0,
  date: `${handle}-${likes}`,
  text,
});

describe('buildYearThemes', () => {
  it('builds one theme list per publisher list', () => {
    const themes = buildYearThemes({
      years: [2025, 2026],
      days: {
        'presse-francaise': [{ day: '2026-06-15', records: [article('a', 'Gaza', 10)] }],
        'medias-societaires-coop-medias': [],
        'presse-francaise-et-medias-societaires-coop-medias': [],
      } as never,
    });
    expect(themes.lists.map((l) => l.list)).toEqual(['presse-francaise', 'medias-societaires-coop-medias', 'presse-francaise-et-medias-societaires-coop-medias']);
    expect(themes.lists[0]?.themes).toHaveLength(1);
    expect(themes.lists[1]?.themes).toEqual([]);
  });

  it('carries the years it compared', () => {
    const themes = buildYearThemes({ years: [2025, 2026], days: { fr: [] } as never });
    expect(themes.years).toEqual([2025, 2026]);
  });
});
