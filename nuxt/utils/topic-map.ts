// The map the reader explores: regions of articles that are about the same
// thing, placed where the embedding put them.
//
// Position carries meaning here. The coordinates come from a projection of
// the sentence embeddings, so two regions near each other are near in
// subject, and the layout is the same on every rebuild. That is why this is
// a projection and not a force simulation: a force layout settles somewhere
// different each time and its distances mean only what the physics made of
// them.

import { datedPath } from './addresses';
import type { PublisherListId } from './publisher-lists';
import { canonicalise } from './entity-canon';
import { entitiesOf, entityIndex } from './entities';
import { bskyPostUrl } from './bluesky-posts';
import { cleanQuote } from './quotes';

export type MapArticle = {
  uri?: string;
  text: string;
  handle: string;
  day: string;
  engagement: number;
  // Every list whose daily top ten ranked this post.
  lists: PublisherListId[];
};

export type MapHeadline = { quote: string; handle: string; day: string; href: string };

// One year of a region: what it carried, and the sentence it carried it with.
// A year the region was silent in is present and empty, because the page puts
// the two years side by side and an absent entry would shift the comparison.
// How many publications a region keeps per year. The artifact ships to every
// reader, so the list is the few that carried the year, not the whole region.
const PUBLICATIONS_PER_YEAR = 5;

export type RegionYear = {
  year: number;
  articles: number;
  engagement: number;
  headline?: MapHeadline;
  publications?: MapHeadline[];
};

export type TopicRegion = {
  id: number;
  label: string;
  terms: string[];
  entities: string[];
  articles: number;
  // In a unit square: the page scales them to whatever room it has.
  x: number;
  y: number;
  from: string;
  to: string;
  headline?: MapHeadline;
  // Present only when the input asked for a comparison.
  years?: RegionYear[];
};

// Two regions are joined when articles in both name the same subject.
export type TopicEdge = { from: number; to: number; shared: string[]; weight: number };

export type TopicMap = {
  articles: number;
  regions: TopicRegion[];
  edges: TopicEdge[];
};

export type TopicMapInput = {
  articles: MapArticle[];
  assignment: number[];
  terms: string[][];
  positions: [number, number][];
  // Supplied once the model has named the regions; until then the terms do.
  names?: (string | undefined)[];
  // The two years to compare, when the page compares them.
  years?: [number, number];
};

const unit = (values: number[]): number[] => {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low;
  return values.map((value) => (span === 0 ? 0.5 : (value - low) / span));
};

// Entities carried by at least two articles of a region: one mention is that
// article's subject, two is the region's.
const ENTITY_FLOOR = 2;

// Two regions are linked only when they share more than one subject. One shared
// name is usually a country every region mentions, and taking it as a link made
// 471 of 595 edges in the French list — a mesh no reader can follow.
const SHARED_FLOOR = 2;

// And a region shows only its strongest links, for the same reason: the whole
// truth about a region's neighbours is a hairball, its three strongest are a
// map.
const LINKS_PER_REGION = 3;

export const buildTopicMap = (input: TopicMapInput): TopicMap => {
  const count = input.terms.length;
  const members: number[][] = Array.from({ length: count }, () => []);

  input.assignment.forEach((cluster, index) => {
    if (cluster >= 0 && cluster < count) (members[cluster] as number[]).push(index);
  });

  const centres = members.map((indexes) => {
    const points = indexes
      .map((index) => input.positions[index])
      .filter((point): point is [number, number] => point !== undefined);
    if (points.length === 0) return [0, 0] as [number, number];
    return [
      points.reduce((sum, [x]) => sum + x, 0) / points.length,
      points.reduce((sum, [, y]) => sum + y, 0) / points.length,
    ] as [number, number];
  });

  const xs = unit(centres.map(([x]) => x));
  const ys = unit(centres.map(([, y]) => y));

  // Read each region against the names the whole corpus wrote, not only its
  // own: a region whose every headline opens with the same place has no text
  // of its own to vouch for it.
  const vocabulary = new Set<string>();
  for (const article of input.articles) {
    for (const name of entitiesOf(cleanQuote(article.text))) vocabulary.add(name);
  }

  const entitiesPerRegion = members.map((indexes) => {
    const texts = indexes.map((index) => cleanQuote(input.articles[index]?.text ?? ''));
    const found = canonicalise(entityIndex(texts, { floor: ENTITY_FLOOR, known: vocabulary }), {
      outlets: indexes.map((index) => input.articles[index]?.handle ?? ''),
    });
    return found.slice(0, 6).map((row) => row.name);
  });

  const regions: TopicRegion[] = members.map((indexes, id) => {
    const days = indexes
      .map((index) => input.articles[index]?.day)
      .filter((day): day is string => day !== undefined)
      .sort();

    const loudest = indexes
      .map((index) => input.articles[index])
      .filter((article): article is MapArticle => article !== undefined)
      .sort((a, b) => b.engagement - a.engagement)[0];

    const quote = loudest ? cleanQuote(loudest.text) : '';
    const terms = input.terms[id] ?? [];

    const years = input.years?.map((year) => {
      const held = indexes
        .map((index) => input.articles[index])
        .filter((article): article is MapArticle => article?.day.startsWith(String(year)) === true);
      const widest = [...held].sort((a, b) => b.engagement - a.engagement);
      const top = widest[0];
      const headline = top ? cleanQuote(top.text) : '';
      const publications = widest
        .slice(0, PUBLICATIONS_PER_YEAR)
        .map((article) => ({
          quote: cleanQuote(article.text),
          handle: article.handle,
          day: article.day,
          href: bskyPostUrl(article.uri) ?? datedPath(article.day),
        }))
        .filter((publication) => publication.quote !== '');
      return {
        year,
        articles: held.length,
        engagement: held.reduce((sum, article) => sum + article.engagement, 0),
        ...(publications.length > 0 ? { publications } : {}),
        ...(top && headline
          ? {
              headline: {
                quote: headline,
                handle: top.handle,
                day: top.day,
                href: datedPath(top.day),
              },
            }
          : {}),
      };
    });

    return {
      id,
      label: input.names?.[id] ?? terms.join(', '),
      terms,
      entities: entitiesPerRegion[id] ?? [],
      articles: indexes.length,
      x: xs[id] ?? 0.5,
      y: ys[id] ?? 0.5,
      from: days[0] ?? '',
      to: days[days.length - 1] ?? '',
      ...(years ? { years } : {}),
      ...(loudest && quote
        ? {
            headline: {
              quote,
              handle: loudest.handle,
              day: loudest.day,
              href: datedPath(loudest.day),
            },
          }
        : {}),
    };
  });

  const candidates: TopicEdge[] = [];
  for (let a = 0; a < regions.length; a += 1) {
    for (let b = a + 1; b < regions.length; b += 1) {
      const here = new Set(regions[a]?.entities ?? []);
      const shared = (regions[b]?.entities ?? []).filter((name) => here.has(name));
      if (shared.length >= SHARED_FLOOR) {
        candidates.push({ from: a, to: b, shared, weight: shared.length });
      }
    }
  }

  // Strongest first, and an edge is kept only while both of its ends still have
  // room. A region's strongest link is therefore never dropped for a weaker one.
  const room = new Map<number, number>();
  const edges = [...candidates]
    .sort((x, y) => y.weight - x.weight || x.from - y.from || x.to - y.to)
    .filter((edge) => {
      const from = room.get(edge.from) ?? 0;
      const to = room.get(edge.to) ?? 0;
      if (from >= LINKS_PER_REGION || to >= LINKS_PER_REGION) return false;
      room.set(edge.from, from + 1);
      room.set(edge.to, to + 1);
      return true;
    })
    .sort((x, y) => x.from - y.from || x.to - y.to);

  return { articles: input.articles.length, regions, edges };
};

export { entitiesOf };
