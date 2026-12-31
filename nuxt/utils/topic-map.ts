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
import type { EntityRecognizer } from './ports/entities';
import { avatarThumbnail, bskyPostUrl } from './bluesky-posts';
import { cleanQuote } from './quotes';

export type MapArticle = {
  uri?: string;
  avatar?: string;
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
export type RegionYear = {
  year: number;
  articles: number;
  engagement: number;
  headline?: MapHeadline;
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
  // The family this subject belongs to, when the map has families.
  family?: number;
  // The press that carried this region, widest first.
  outlets?: { handle: string; articles: number; years?: { year: number; articles: number }[] }[];
  // How many distinct titles carried it, filled in where the publications
  // record can answer it.
  carriers?: number;
  // Present only when the input asked for a comparison.
  years?: RegionYear[];
};

// How many outlets a region names. A daily top ten over two years is carried
// by a handful of outlets each; past the first few the tail says little.
const OUTLETS_PER_REGION = 4;

// An outlet, placed among the subjects it covered rather than on a list of
// its own: the map is the subjects and the press that carried them.
export type MapOutlet = {
  handle: string;
  articles: number;
  avatar?: string;
  x: number;
  y: number;
  regions: number[];
  years?: { year: number; articles: number }[];
};

// Two regions are joined when articles in both name the same subject.
export type TopicEdge = { from: number; to: number; shared: string[]; weight: number };

// The level above a subject: the neighbourhood of subjects a reader takes in
// at once. Its place on the drawing is not stored, because it is wherever its
// subjects are — including after a reader has dragged one of them.
export type TopicFamily = {
  id: number;
  label: string;
  articles: number;
  subjects: number[];
};

import type { MediaHolder } from './media-holders';

export type TopicMap = {
  articles: number;
  regions: TopicRegion[];
  edges: TopicEdge[];
  outlets?: MapOutlet[];
  families?: TopicFamily[];
  /** Who holds the titles this map draws, attached when the map is read. */
  holders?: MediaHolder[];
};

export type TopicMapInput = {
  articles: MapArticle[];
  recognizer: EntityRecognizer;
  assignment: number[];
  terms: string[][];
  positions: [number, number][];
  // Supplied once the model has named the regions; until then the terms do.
  names?: (string | undefined)[];
  // Which family each region belongs to, and what each family is called.
  families?: { of: number[]; labels: string[] };
  // The two years to compare, when the page compares them.
  years?: [number, number];
};

// The transform that puts a set of values in [0, 1], kept rather than applied,
// so an article can be placed on the same scale as the regions it belongs to.
const unitScale = (values: number[]): ((value: number) => number) => {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low;
  return (value: number) => (span === 0 ? 0.5 : (value - low) / span);
};

const unit = (values: number[]): number[] => values.map(unitScale(values));

const mean = (values: number[]): number =>
  values.length === 0 ? 0.5 : values.reduce((sum, value) => sum + value, 0) / values.length;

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

  const scaleX = unitScale(centres.map(([x]) => x));
  const scaleY = unitScale(centres.map(([, y]) => y));
  const xs = centres.map(([x]) => scaleX(x));
  const ys = centres.map(([, y]) => scaleY(y));

  // Read each region against the names the whole corpus wrote, not only its
  // own: a region whose every headline opens with the same place has no text
  // of its own to vouch for it.
  const vocabulary = new Set<string>();
  for (const article of input.articles) {
    for (const name of input.recognizer.recognize(cleanQuote(article.text))) vocabulary.add(name);
  }

  const entitiesPerRegion = members.map((indexes) => {
    const texts = indexes.map((index) => cleanQuote(input.articles[index]?.text ?? ''));
    const found = canonicalise(
      input.recognizer.index(texts, { floor: ENTITY_FLOOR, known: vocabulary }),
      {
        outlets: indexes.map((index) => input.articles[index]?.handle ?? ''),
      },
    );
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
      return {
        year,
        articles: held.length,
        engagement: held.reduce((sum, article) => sum + article.engagement, 0),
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

    const perOutlet = new Map<string, number>();
    for (const index of indexes) {
      const held = input.articles[index];
      if (!held) continue;
      perOutlet.set(held.handle, (perOutlet.get(held.handle) ?? 0) + 1);
    }
    const carriedBy = [...perOutlet.entries()]
      .map(([handle, count]) => ({ handle, articles: count }))
      .sort((a, b) => b.articles - a.articles || a.handle.localeCompare(b.handle))
      .slice(0, OUTLETS_PER_REGION);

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
      ...(input.families?.of[id] !== undefined ? { family: input.families.of[id] } : {}),
      ...(carriedBy.length > 0 ? { outlets: carriedBy } : {}),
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

  // An outlet sits at the mean of the positions of its own articles, which is
  // the same arithmetic that places a region: it lands among the subjects it
  // covered, and between them when it covered several.
  // A tie is drawn only where the outlet is one of the few the region names.
  // Every large title touches nearly every subject over two years, so tying
  // each to all of them draws a hairball that says nothing.
  const leads = new Map(
    regions.map((region) => [
      region.id,
      new Set((region.outlets ?? []).map((outlet) => outlet.handle)),
    ]),
  );

  type OutletSpot = { xs: number[]; ys: number[] };

  const perOutlet = new Map<
    string,
    {
      xs: number[];
      ys: number[];
      // Where it filed, subject by subject: the mean of everything it wrote
      // is the middle of the map for an outlet that writes about everything,
      // and the middle of the map is about nothing.
      spots: Map<number, OutletSpot>;
      regions: Set<number>;
      years: Map<number, number>;
      avatar?: string;
    }
  >();
  input.articles.forEach((held, index) => {
    const region = input.assignment[index];
    const point = input.positions[index];
    if (held === undefined || region === undefined || region < 0 || !point) return;
    const entry = perOutlet.get(held.handle) ?? {
      xs: [],
      ys: [],
      spots: new Map<number, OutletSpot>(),
      regions: new Set<number>(),
      years: new Map<number, number>(),
    };
    entry.avatar = entry.avatar ?? avatarThumbnail(held.avatar);
    entry.xs.push(scaleX(point[0]));
    entry.ys.push(scaleY(point[1]));
    const spot = entry.spots.get(region) ?? { xs: [], ys: [] };
    spot.xs.push(scaleX(point[0]));
    spot.ys.push(scaleY(point[1]));
    entry.spots.set(region, spot);
    if (leads.get(region)?.has(held.handle) === true) entry.regions.add(region);
    const year = Number(held.day.slice(0, 4));
    entry.years.set(year, (entry.years.get(year) ?? 0) + 1);
    perOutlet.set(held.handle, entry);
  });

  // Where an outlet stands: on the subject it holds the largest share of.
  // Averaging over everything it filed sends every wide outlet to the same
  // spot — the centre of the cloud — where they cover one another and say
  // nothing about what each is for. Share, not count, so a subject one
  // outlet almost alone carried outweighs a big one it carried a tenth of.
  const held = new Map(regions.map((region) => [region.id, region.articles]));
  const stands = (spots: Map<number, OutletSpot>): { x: number; y: number } => {
    const weighed = [...spots.entries()]
      .map(([region, spot]) => ({
        region,
        spot,
        share: spot.xs.length / Math.max(1, held.get(region) ?? spot.xs.length),
      }))
      .sort(
        (a, b) =>
          b.share - a.share || b.spot.xs.length - a.spot.xs.length || a.region - b.region,
      );
    const home = weighed[0]?.spot;
    return home ? { x: mean(home.xs), y: mean(home.ys) } : { x: 0.5, y: 0.5 };
  };

  const outlets: MapOutlet[] = [...perOutlet.entries()]
    .map(([handle, entry]) => ({
      handle,
      articles: entry.xs.length,
      ...(entry.avatar ? { avatar: entry.avatar } : {}),
      ...stands(entry.spots),
      regions: [...entry.regions].sort((a, b) => a - b),
      ...(input.years
        ? { years: input.years.map((year) => ({ year, articles: entry.years.get(year) ?? 0 })) }
        : {}),
    }))
    .sort((a, b) => b.articles - a.articles || a.handle.localeCompare(b.handle));

  // What the map holds, not what it was handed: an article whose region no
  // word could name is in no subject, and the figure must not count it.
  const placed = regions.reduce((sum, region) => sum + region.articles, 0);

  // A family holds whatever its subjects hold here: the grouping is the same
  // in every list, the weight is each list's own. One a list never reached is
  // left out rather than drawn empty.
  const families = input.families
    ? input.families.labels
        .map((label, id) => {
          const subjects = regions.filter(
            (region) => region.family === id && region.articles > 0,
          );
          return {
            id,
            label,
            articles: subjects.reduce((sum, region) => sum + region.articles, 0),
            subjects: subjects.map((region) => region.id),
          };
        })
        .filter((family) => family.subjects.length > 0)
    : undefined;

  return { articles: placed, regions, edges, outlets, ...(families ? { families } : {}) };
};
