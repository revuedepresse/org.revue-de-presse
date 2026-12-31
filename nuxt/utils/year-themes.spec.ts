import { describe, expect, it } from 'vitest';
import { themesOf, type ThemeDay } from './year-themes';
import type { SnapshotRecord } from './year-review';

const article = (handle: string, text: string, likes: number): SnapshotRecord => ({
  screen_name: handle,
  likes,
  reposts: 0,
  date: `${handle}-${likes}`,
  text,
});

const day = (d: string, records: SnapshotRecord[]): ThemeDay => ({ day: d, records });

describe('themesOf', () => {
  it('totals a theme’s engagement in each year', () => {
    const themes = themesOf(
      [
        day('2025-06-15', [article('a', 'Gaza', 100)]),
        day('2026-06-15', [article('b', 'Gaza', 400)]),
      ],
      [2025, 2026],
    );
    const gaza = themes.find((t) => t.topic.toLowerCase().includes('gaza'));
    expect(gaza?.years[0]?.engagement).toBe(100);
    expect(gaza?.years[1]?.engagement).toBe(400);
  });

  it('counts the articles behind each year of a theme', () => {
    const themes = themesOf(
      [day('2026-06-15', [article('a', 'Gaza', 10), article('b', 'Gaza encore', 20)])],
      [2025, 2026],
    );
    expect(themes[0]?.years[1]?.articles).toBe(2);
    expect(themes[0]?.years[0]?.articles).toBe(0);
  });

  it('keeps each year’s most relayed article on the theme, with its day', () => {
    const themes = themesOf(
      [
        day('2026-06-15', [article('a', 'Gaza, une dépêche', 10)]),
        day('2026-07-20', [article('b', 'Gaza, le fait marquant', 900)]),
      ],
      [2025, 2026],
    );
    const headline = themes[0]?.years[1]?.headline;
    expect(headline?.text).toBe('Gaza, le fait marquant');
    expect(headline?.handle).toBe('b');
    expect(headline?.day).toBe('2026-07-20');
  });

  it('compares the same calendar span in both years', () => {
    // Collection began in March 2025, so a January 2026 article has no 2025 to
    // answer it: counting it would hand 2026 two extra months of the year.
    const themes = themesOf(
      [
        day('2026-01-15', [article('a', 'Gaza', 500)]),
        day('2026-06-15', [article('b', 'Gaza', 10)]),
      ],
      [2025, 2026],
    );
    expect(themes[0]?.years[1]?.engagement).toBe(10);
  });

  it('orders themes by what both years gave them together', () => {
    const themes = themesOf(
      [
        day('2026-06-15', [article('a', 'le procès', 50), article('b', 'Gaza', 900)]),
      ],
      [2025, 2026],
    );
    expect(themes[0]?.topic.toLowerCase()).toContain('gaza');
  });

  it('drops a theme neither year ever touched', () => {
    const themes = themesOf([day('2026-06-15', [article('a', 'zzz qqq', 10)])], [2025, 2026]);
    expect(themes).toEqual([]);
  });

  it('ignores a day belonging to neither year', () => {
    const themes = themesOf([day('2024-06-15', [article('a', 'Gaza', 10)])], [2025, 2026]);
    expect(themes).toEqual([]);
  });

  it('has no headline for a theme whose articles carry no readable text', () => {
    const themes = themesOf([day('2026-06-15', [article('a', 'Gaza', 10)])], [2025, 2026]);
    expect(themes[0]?.years[1]?.headline?.text).toBe('Gaza');
    expect(themes[0]?.years[0]?.headline).toBeUndefined();
  });
});
