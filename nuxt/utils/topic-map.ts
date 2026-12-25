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
import { canonicalise } from './entity-canon';
import { entitiesOf, entityIndex } from './entities';
import { cleanQuote } from './quotes';

export type MapArticle = {
  text: string;
  handle: string;
  day: string;
  engagement: number;
  list: string;
};

export type MapHeadline = { quote: string; handle: string; day: string; href: string };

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

  const edges: TopicEdge[] = [];
  for (let a = 0; a < regions.length; a += 1) {
    for (let b = a + 1; b < regions.length; b += 1) {
      const here = new Set(regions[a]?.entities ?? []);
      const shared = (regions[b]?.entities ?? []).filter((name) => here.has(name));
      if (shared.length > 0) {
        edges.push({ from: a, to: b, shared, weight: shared.length });
      }
    }
  }

  return { articles: input.articles.length, regions, edges };
};

export { entitiesOf };
