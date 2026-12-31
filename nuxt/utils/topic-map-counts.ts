// What a keyword holds: the publications that say one of the words it is
// drawn by, which is what pressing it lists. Counted from the same record
// the page lists from, by the same matcher.

import { saysWord, wordsOfLabel } from '@design-system/utils/publications-by-words';
import type { PublisherListId } from './publisher-lists';
import type { TopicPublicationsArtifact } from './topic-publications';

export type RegionCount = { articles: number; years: { year: number; articles: number }[] };

export const articlesPerRegion = (
  publications: TopicPublicationsArtifact,
  list: PublisherListId,
  regions: { id: number; label: string }[],
): Map<number, RegionCount> => {
  const counted = new Map<number, RegionCount>();
  const held = publications.lists.find((entry) => entry.list === list);
  if (!held) return counted;

  for (const region of regions) {
    const words = wordsOfLabel(region.label);
    const perYear = new Map<number, number>(publications.years.map((year) => [year, 0]));
    let articles = 0;

    for (const at of held.regions[region.id] ?? []) {
      const post = publications.posts[at];
      if (!post) continue;
      if (!words.some((word) => saysWord(post.text, word))) continue;
      articles += 1;
      const year = Number(post.at.slice(0, 4));
      if (perYear.has(year)) perYear.set(year, (perYear.get(year) ?? 0) + 1);
    }

    counted.set(region.id, {
      articles,
      years: publications.years.map((year) => ({ year, articles: perYear.get(year) ?? 0 })),
    });
  }
  return counted;
};

export type OutletCount = {
  handle: string;
  articles: number;
  years: { year: number; articles: number }[];
};

// Who carried a keyword, counted the way the keyword itself is counted: the
// same list, the same matcher, split by year, so the tallies beside a cell
// decompose that cell rather than a different quantity.
export const outletsPerRegion = (
  publications: TopicPublicationsArtifact,
  list: PublisherListId,
  regions: { id: number; label: string }[],
): Map<number, OutletCount[]> => {
  const counted = new Map<number, OutletCount[]>();
  const held = publications.lists.find((entry) => entry.list === list);
  if (!held) return counted;

  for (const region of regions) {
    const words = wordsOfLabel(region.label);
    const byHandle = new Map<string, Map<number, number>>();

    for (const at of held.regions[region.id] ?? []) {
      const post = publications.posts[at];
      if (!post) continue;
      if (!words.some((word) => saysWord(post.text, word))) continue;
      const year = Number(post.at.slice(0, 4));
      const years = byHandle.get(post.handle) ?? new Map<number, number>();
      years.set(year, (years.get(year) ?? 0) + 1);
      byHandle.set(post.handle, years);
    }

    const outlets = [...byHandle.entries()]
      .map(([handle, years]) => ({
        handle,
        articles: [...years.values()].reduce((sum, count) => sum + count, 0),
        years: [...years.entries()]
          .sort(([one], [other]) => one - other)
          .map(([year, articles]) => ({ year, articles })),
      }))
      .sort((one, other) => other.articles - one.articles || one.handle.localeCompare(other.handle));

    counted.set(region.id, outlets);
  }
  return counted;
};

// How many publications the map accounts for at all. An article under two
// keywords is one article.
export const articlesInAll = (
  publications: TopicPublicationsArtifact,
  list: PublisherListId,
  regions: { id: number; label: string }[],
): number => {
  const held = publications.lists.find((entry) => entry.list === list);
  if (!held) return 0;
  const seen = new Set<number>();

  for (const region of regions) {
    const words = wordsOfLabel(region.label);
    for (const at of held.regions[region.id] ?? []) {
      const post = publications.posts[at];
      if (!post) continue;
      if (words.some((word) => saysWord(post.text, word))) seen.add(at);
    }
  }
  return seen.size;
};
