import { describe, expect, it } from 'vitest';
import { twoPressesOf, TOP_PER_PRESS, type PressDay } from './two-presses';
import type { SnapshotRecord } from './year-review';

const article = (handle: string, text: string, likes: number): SnapshotRecord => ({
  screen_name: handle,
  likes,
  reposts: 0,
  date: `${handle}-${likes}`,
  text,
});

const day = (d: string, records: SnapshotRecord[]): PressDay => ({ day: d, records });

describe('twoPressesOf', () => {
  const input = {
    established: [
      day('2026-06-15', [article('lemonde.fr', 'La une du Monde', 900)]),
      day('2026-06-16', [article('afp.com', 'Dépêche AFP', 300)]),
    ],
    cooperative: [day('2026-06-15', [article('disclose.ngo', 'Enquête Disclose', 500)])],
  };

  it('groups the days into ISO weeks', () => {
    const weeks = twoPressesOf(input);
    expect(weeks).toHaveLength(1);
    expect(weeks[0]?.week).toBe(25);
    expect(weeks[0]?.year).toBe(2026);
    expect(weeks[0]?.monday).toBe('2026-06-15');
  });

  it('ranks each press world by what it relayed most', () => {
    const week = twoPressesOf(input)[0];
    expect(week?.sides[0]?.articles[0]?.handle).toBe('lemonde.fr');
    expect(week?.sides[0]?.articles[0]?.engagement).toBe(900);
    expect(week?.sides[1]?.articles[0]?.handle).toBe('disclose.ngo');
  });

  it('keeps the two worlds apart, never merging their rankings', () => {
    const week = twoPressesOf(input)[0];
    const established = week?.sides[0]?.articles.map((a) => a.handle) ?? [];
    expect(established).not.toContain('disclose.ngo');
  });

  it('keeps at most a handful per side, each with the day it ran', () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      day(`2026-06-1${i % 7}`, [article(`o${i}.fr`, `Article ${i}`, 100 - i)]),
    );
    const week = twoPressesOf({ established: many, cooperative: [] })[0];
    expect(week?.sides[0]?.articles).toHaveLength(TOP_PER_PRESS);
    expect(week?.sides[0]?.articles[0]?.day).toMatch(/^2026-06-/);
  });

  it('counts what each world published and drew that week', () => {
    const week = twoPressesOf(input)[0];
    expect(week?.sides[0]?.articles_count).toBe(2);
    expect(week?.sides[0]?.engagement).toBe(1200);
    expect(week?.sides[1]?.articles_count).toBe(1);
  });

  it('keeps a week only one world covered, saying the other is empty', () => {
    const week = twoPressesOf({
      established: [day('2026-06-15', [article('a.fr', 'x', 10)])],
      cooperative: [],
    })[0];
    expect(week?.sides[1]?.articles).toEqual([]);
    expect(week?.sides[1]?.engagement).toBe(0);
  });

  it('spans every year the snapshots cover, oldest week first', () => {
    const weeks = twoPressesOf({
      established: [
        day('2026-06-15', [article('a.fr', 'cette année', 10)]),
        day('2025-06-16', [article('b.fr', 'l’an dernier', 10)]),
      ],
      cooperative: [],
    });
    expect(weeks.map((w) => [w.year, w.week])).toEqual([
      [2025, 25],
      [2026, 25],
    ]);
  });

  it('orders the weeks through the year', () => {
    const weeks = twoPressesOf({
      established: [
        day('2026-09-07', [article('a.fr', 'septembre', 10)]),
        day('2026-02-02', [article('b.fr', 'février', 10)]),
      ],
      cooperative: [],
    });
    expect(weeks.map((w) => w.week)).toEqual([6, 37]);
  });

  it('shows one article once, however many days it was collected on', () => {
    const week = twoPressesOf({
      established: [
        day('2026-06-15', [article('afp.com', 'Mort de Nahel : le parquet requiert', 900)]),
        day('2026-06-16', [article('afp.com', 'Mort de Nahel : le parquet requiert', 850)]),
        day('2026-06-17', [article('lemonde.fr', 'Autre sujet', 400)]),
      ],
      cooperative: [],
    })[0];
    const quotes = week?.sides[0]?.articles.map((a) => a.text) ?? [];
    expect(quotes).toEqual(['Mort de Nahel : le parquet requiert', 'Autre sujet']);
  });

  it('lets one outlet speak once, so a column shows the week and not a title', () => {
    const week = twoPressesOf({
      established: [
        day('2026-06-15', [
          article('bonpote.com', 'Premier', 900),
          article('bonpote.com', 'Deuxième', 880),
          article('bonpote.com', 'Troisième', 870),
          article('politis.fr', 'Quatrième', 400),
          article('basta.media', 'Cinquième', 300),
        ]),
      ],
      cooperative: [],
    })[0];
    expect(week?.sides[0]?.articles.map((a) => a.handle)).toEqual([
      'bonpote.com',
      'politis.fr',
      'basta.media',
    ]);
  });

  it('falls back to a second article from one outlet when no other published', () => {
    const week = twoPressesOf({
      established: [
        day('2026-06-15', [
          article('bonpote.com', 'Premier', 900),
          article('bonpote.com', 'Deuxième', 880),
        ]),
      ],
      cooperative: [],
    })[0];
    expect(week?.sides[0]?.articles).toHaveLength(2);
  });

  it('drops an article with nothing quotable', () => {
    const week = twoPressesOf({
      established: [day('2026-06-15', [article('a.fr', '   ', 900)])],
      cooperative: [],
    })[0];
    expect(week?.sides[0]?.articles).toEqual([]);
  });
});
