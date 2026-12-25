// What the page draws: the regions as dots, the links between them, and the
// same figures again as rows.
//
// The geometry is settled here rather than in the component, for the same
// reason the other figures of this review settle theirs here: it is arithmetic
// with edge cases — a dot must stay inside the frame whatever its radius — and
// arithmetic is cheaper to test than a rendering.

import type { RegionYear, TopicEdge, TopicMap, TopicRegion } from './topic-map';

// A square, so the projection's two axes keep the same scale: a region twice as
// far in x as in y must look twice as far.
export const TOPIC_MAP_VIEWBOX = { width: 100, height: 100 } as const;

const MIN_RADIUS = 1.6;
const MAX_RADIUS = 7;

// Under this share of a region's own total, a year's lead is noise rather than
// a move: 5% of a 50-article region is two or three articles.
const STEADY = 0.05;

export type TopicMapDot = {
  id: number;
  label: string;
  cx: number;
  cy: number;
  r: number;
  articles: number;
};

export type TopicMapLink = {
  from: number;
  to: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  shared: string[];
};

export type TopicMapRow = {
  id: number;
  label: string;
  entities: string[];
  articles: number;
  years: RegionYear[];
  direction: 'up' | 'down' | 'steady';
};

export type TopicMapView = {
  articles: number;
  regions: number;
  years: [number, number];
  dots: TopicMapDot[];
  links: TopicMapLink[];
  rows: TopicMapRow[];
};

const radiusOf = (articles: number, widest: number): number => {
  if (widest <= 0) return MIN_RADIUS;
  // Area carries the count, so the radius goes as its square root: a region
  // that carried twice as much covers twice the ink rather than four times it.
  // The floor is the one departure, and it only reaches the regions that would
  // otherwise be invisible — a dot the reader cannot see says nothing at all.
  const proportional = MAX_RADIUS * Math.sqrt(Math.max(articles, 0) / widest);
  return Math.max(MIN_RADIUS, proportional);
};

const directionOf = (years: RegionYear[] | undefined, articles: number): TopicMapRow['direction'] => {
  const first = years?.[0]?.articles ?? 0;
  const second = years?.[1]?.articles ?? 0;
  const moved = second - first;
  if (articles > 0 && Math.abs(moved) / articles < STEADY) return 'steady';
  if (moved > 0) return 'up';
  if (moved < 0) return 'down';
  return 'steady';
};

export const topicMapViewModel = (map: TopicMap, years: [number, number]): TopicMapView => {
  const widest = map.regions.reduce((most, region) => Math.max(most, region.articles), 0);

  const dots: TopicMapDot[] = map.regions.map((region: TopicRegion) => {
    const r = radiusOf(region.articles, widest);
    // The coordinates arrive in a unit square. Inset by the radius so a region
    // at an extreme is drawn whole rather than half outside the frame — the
    // fault the constellation shipped once and was caught rendering.
    const span = { x: TOPIC_MAP_VIEWBOX.width - 2 * r, y: TOPIC_MAP_VIEWBOX.height - 2 * r };
    return {
      id: region.id,
      label: region.label,
      cx: r + region.x * span.x,
      cy: r + region.y * span.y,
      r,
      articles: region.articles,
    };
  });

  const places = new Map(dots.map((dot) => [dot.id, dot]));

  const links: TopicMapLink[] = map.edges.flatMap((edge: TopicEdge) => {
    const from = places.get(edge.from);
    const to = places.get(edge.to);
    if (!from || !to) return [];
    return [
      {
        from: edge.from,
        to: edge.to,
        x1: from.cx,
        y1: from.cy,
        x2: to.cx,
        y2: to.cy,
        shared: edge.shared,
      },
    ];
  });

  const rows: TopicMapRow[] = [...map.regions]
    .sort((a, b) => b.articles - a.articles || a.id - b.id)
    .map((region) => ({
      id: region.id,
      label: region.label,
      entities: region.entities,
      articles: region.articles,
      years: region.years ?? [],
      direction: directionOf(region.years, region.articles),
    }));

  return {
    articles: map.articles,
    regions: map.regions.length,
    years,
    dots,
    links,
    rows,
  };
};
