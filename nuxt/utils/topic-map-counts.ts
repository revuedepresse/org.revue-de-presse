// What a keyword holds, counted from the publications the page lists under
// it rather than from the clustering that gathered them.
//
// The generator files an article under a keyword by proximity: for "Gaza" in
// 2026 that was 222 articles, of which 73 said the word — the rest said
// Israël, la Cisjordanie, les Palestiniens. The drawing showed 222 and the
// panel listed 73, and nothing joined the two numbers. Counting here closes
// that: a keyword's number is the number of publications that say one of the
// words it is drawn by, which is what pressing it lists.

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

// The ground the figure stands on: how many publications the map accounts for
// at all. An article under two keywords is one article, so it is counted once.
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
