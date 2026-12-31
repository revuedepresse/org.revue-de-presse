// What the page draws: the regions as dots, the links between them, and the
// same figures again as rows.
//
// The geometry is settled here rather than in the component, for the same
// reason the other figures of this review settle theirs here: it is arithmetic
// with edge cases — a dot must stay inside the frame whatever its radius — and
// arithmetic is cheaper to test than a rendering.

import { avatarThumbnail } from './bluesky-posts';
import type { MediaHolder } from './media-holders';
import type { ReadEdge, ReadMap, ReadRegion, ReadYear } from './topic-map-as-read';

// A square, so the projection's two axes keep the same scale: a region twice as
// far in x as in y must look twice as far.
export const TOPIC_MAP_VIEWBOX = { width: 100, height: 100 } as const;

const MIN_RADIUS = 1.6;
const MAX_RADIUS = 7;

// An outlet's mark is smaller than a region's: it is the press, not the
// subject, and sixty regions already fill the frame.
const MARK_RADIUS = { min: 1, max: 3.2 } as const;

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
  // The press that carried it, so pointing at a subject says whose it is.
  outlets: string[];
  // How many distinct titles carried it: breadth where `articles` is loudness.
  carriers?: number;
  // The family this subject sits in, which the drawing rings behind it.
  family?: number;
  // The words the subject is matched on when a reader opens its publications.
  keywords: string[];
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

// An outlet on the drawing. It is placed like a region and sized like one, but
// it is not one: it is who carried the subjects, not what they were about.
export type TopicMapMark = {
  handle: string;
  label?: string;
  avatar?: string;
  // What it carried, so pointing at a face says what the outlet covered.
  subjects: string[];
  cx: number;
  cy: number;
  r: number;
  articles: number;
};

// An outlet joined to a subject it carried.
export type TopicMapTie = {
  handle: string;
  to: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

export type TopicMapCarrier = { handle: string; articles: number; avatar?: string };

export type TopicMapRow = {
  id: number;
  label: string;
  // The words the subject is matched on when a reader opens its publications.
  keywords: string[];
  articles: number;
  years: ReadYear[];
  direction: 'up' | 'down' | 'steady';
  // The press that carried the subject, widest first, each with the face it
  // is known by: a name alone leaves the reader to guess which outlet on the
  // drawing it stands for.
  outlets: TopicMapCarrier[];
  // What the titles on screen do not account for: the count beside a row is
  // every title, the faces are the widest few.
  othersArticles: number;
  family?: number;
  // What the second year gained or lost on the first, and that move against
  // the widest move on the page: a column of bars is read in one pass, where
  // a column of pairs of figures is read subject by subject.
  delta: number;
  share: number;
};

// A family and the subjects under it: the same table read one level up, so a
// reader sees the shape of the year before its fifty-three details.
export type TopicMapGroup = {
  id: number;
  label: string;
  articles: number;
  years: { year: number; articles: number }[];
  direction: TopicMapRow['direction'];
  delta: number;
  share: number;
  rows: TopicMapRow[];
};

export type TopicMapView = {
  articles: number;
  regions: number;
  years: [number, number];
  dots: TopicMapDot[];
  links: TopicMapLink[];
  marks: TopicMapMark[];
  ties: TopicMapTie[];
  rows: TopicMapRow[];
  groups: TopicMapGroup[];
  // Who holds the titles drawn here, where the record says.
  holders?: MediaHolder[];
};

// What a subject is matched on: the three words it was clustered on, or the
// words of its own name when the map named none.
const wordsOf = (region: { terms?: string[]; label: string }): string[] =>
  region.terms && region.terms.length > 0
    ? region.terms.slice(0, 3)
    : region.label
        .split(/[,/·]+/)
        .map((word) => word.trim())
        .filter(Boolean);

const radiusOf = (articles: number, widest: number): number => {
  if (widest <= 0) return MIN_RADIUS;
  // Area carries the count, so the radius goes as its square root: a region
  // that carried twice as much covers twice the ink rather than four times it.
  // The floor is the one departure, and it only reaches the regions that would
  // otherwise be invisible — a dot the reader cannot see says nothing at all.
  const proportional = MAX_RADIUS * Math.sqrt(Math.max(articles, 0) / widest);
  return Math.max(MIN_RADIUS, proportional);
};

const movedBy = (years: { articles: number }[] | undefined): number =>
  (years?.[1]?.articles ?? 0) - (years?.[0]?.articles ?? 0);

// Every bar on the page is drawn to the same scale, so two of them can be
// compared by eye. The widest move fills its cell and the rest follow.
const shareOf = (moved: number, widest: number): number =>
  widest <= 0 ? 0 : Math.abs(moved) / widest;

const directionOf = (years: ReadYear[] | undefined, articles: number): TopicMapRow['direction'] => {
  const first = years?.[0]?.articles ?? 0;
  const second = years?.[1]?.articles ?? 0;
  const moved = second - first;
  if (articles > 0 && Math.abs(moved) / articles < STEADY) return 'steady';
  if (moved > 0) return 'up';
  if (moved < 0) return 'down';
  return 'steady';
};

// How much of a region, or of an outlet, belongs to the year on screen. With
// no year asked for, the whole of it.
const heldIn = (
  years: { year: number; articles: number }[] | undefined,
  only: number | undefined,
  whole: number,
): number => (only === undefined ? whole : (years?.find((entry) => entry.year === only)?.articles ?? 0));

export type TopicMapOptions = {
  // One of the two years, when the reader has asked to see it alone.
  only?: number;
};

export const topicMapViewModel = (
  map: ReadMap,
  years: [number, number],
  { only }: TopicMapOptions = {},
): TopicMapView => {
  const carried = (region: ReadRegion): number => heldIn(region.years, only, region.articles);
  const widest = map.regions.reduce((most, region) => Math.max(most, carried(region)), 0);

  // Each end of the link names the other: a subject says who carried it, an
  // outlet says what it covered. The drawing lights the ties between them,
  // which answers "which" only while the reader is pointing at one.
  const faces = new Map((map.outlets ?? []).map((outlet) => [outlet.handle, avatarThumbnail(outlet.avatar)]));
  const carriersOf = (region: ReadRegion): TopicMapCarrier[] =>
    (region.outlets ?? [])
      .map((outlet) => {
        const face = faces.get(outlet.handle);
        return {
          handle: outlet.handle,
          articles: heldIn(outlet.years, only, outlet.articles),
          ...(face ? { avatar: face } : {}),
        };
      })
      .filter((outlet) => outlet.articles > 0)
      .sort((one, other) => other.articles - one.articles);

  // What the faces on screen leave out, so three tallies and this remainder
  // add up to the count beside them.
  const FACES = 3;
  const othersOf = (region: ReadRegion, outlets: TopicMapCarrier[]): number => {
    const shown = outlets.slice(0, FACES).reduce((sum, outlet) => sum + outlet.articles, 0);
    return Math.max(carried(region) - shown, 0);
  };
  const named = new Map(map.regions.map((region) => [region.id, region.label]));

  // A subject the year on screen never carried is not a subject of that year:
  // it is left out rather than drawn empty.
  const subjects = map.regions.filter((region: ReadRegion) => carried(region) > 0);

  const dots: TopicMapDot[] = subjects.map((region: ReadRegion) => {
    const r = radiusOf(carried(region), widest);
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
      articles: carried(region),
      outlets: (region.outlets ?? []).map((outlet) => outlet.handle),
      ...(region.carriers !== undefined ? { carriers: region.carriers } : {}),
      ...(region.family !== undefined ? { family: region.family } : {}),
      keywords: wordsOf(region),
    };
  });

  const places = new Map(dots.map((dot) => [dot.id, dot]));

  const links: TopicMapLink[] = map.edges.flatMap((edge: ReadEdge) => {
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

  // What each title carried of the keywords, for the year on screen.
  const carriedBy = new Map<string, number>();
  for (const region of map.regions) {
    for (const outlet of region.outlets ?? []) {
      const some = heldIn(outlet.years, only, outlet.articles);
      if (some > 0) carriedBy.set(outlet.handle, (carriedBy.get(outlet.handle) ?? 0) + some);
    }
  }
  const counted = carriedBy.size > 0;

  // The keywords each title actually carried, which is what a press on it
  // opens. The clustering's own list says where a title sits, not what its
  // publications say.
  const carriedIn = new Map<string, number[]>();
  for (const region of map.regions) {
    for (const outlet of region.outlets ?? []) {
      if (heldIn(outlet.years, only, outlet.articles) <= 0) continue;
      carriedIn.set(outlet.handle, [...(carriedIn.get(outlet.handle) ?? []), region.id]);
    }
  }

  const held = (outlet: {
    handle: string;
    years?: { year: number; articles: number }[];
    articles: number;
  }) => (counted ? (carriedBy.get(outlet.handle) ?? 0) : heldIn(outlet.years, only, outlet.articles));

  // Only the titles that carried something are drawn.
  const carrying = (map.outlets ?? []).filter((outlet) => held(outlet) > 0);

  const loudestOutlet = carrying.reduce((most, outlet) => Math.max(most, held(outlet)), 0);

  const nearest = (from: { cx: number; cy: number }): number | undefined => {
    let found: number | undefined;
    let closest = Infinity;
    for (const [id, place] of places) {
      const away = (place.cx - from.cx) ** 2 + (place.cy - from.cy) ** 2;
      if (away < closest) {
        closest = away;
        found = id;
      }
    }
    return found;
  };

  // The subjects an outlet is drawn against: those naming it as a carrier, or
  // failing that the one it stands on.
  const standsOn = (
    outlet: { handle: string; regions: number[] },
    at: { cx: number; cy: number },
  ): number[] => {
    const carried = (carriedIn.get(outlet.handle) ?? []).filter((id) => places.has(id));
    if (carried.length > 0) return carried;
    const named = counted ? [] : outlet.regions.filter((id) => places.has(id));
    if (named.length > 0) return named;
    const closest = nearest(at);
    return closest === undefined ? [] : [closest];
  };

  // The subjects are recorded as fractions of the square; the outlets are
  // recorded in units of their own and have to be brought onto the same
  // scale before the square's own formula can place them.
  const reach = {
    low: { x: Math.min(...carrying.map((one) => one.x)), y: Math.min(...carrying.map((one) => one.y)) },
    high: { x: Math.max(...carrying.map((one) => one.x)), y: Math.max(...carrying.map((one) => one.y)) },
  };
  const asFraction = (at: number, low: number, high: number): number =>
    high - low <= 0 ? 0.5 : (at - low) / (high - low);

  const marks: TopicMapMark[] = carrying.map((outlet) => {
    const fraction = {
      x: asFraction(outlet.x, reach.low.x, reach.high.x),
      y: asFraction(outlet.y, reach.low.y, reach.high.y),
    };
    const r =
      loudestOutlet <= 0
        ? MARK_RADIUS.min
        : Math.max(
            MARK_RADIUS.min,
            MARK_RADIUS.max * Math.sqrt(Math.max(held(outlet), 0) / loudestOutlet),
          );
    const span = { x: TOPIC_MAP_VIEWBOX.width - 2 * r, y: TOPIC_MAP_VIEWBOX.height - 2 * r };
    return {
      handle: outlet.handle,
      ...(outlet.avatar ? { avatar: avatarThumbnail(outlet.avatar) } : {}),
      cx: r + fraction.x * span.x,
      cy: r + fraction.y * span.y,
      r,
      articles: held(outlet),
      subjects: standsOn(outlet, {
        cx: r + fraction.x * span.x,
        cy: r + fraction.y * span.y,
      }).flatMap(
        (id) => {
          const label = named.get(id);
          return label === undefined ? [] : [label];
        },
      ),
    };
  });

  const marked = new Map(marks.map((mark) => [mark.handle, mark]));


  const ties: TopicMapTie[] = carrying.flatMap((outlet) => {
    const from = marked.get(outlet.handle);
    if (!from) return [];
    return standsOn(outlet, from).flatMap((id) => {
      const to = places.get(id);
      if (!to) return [];
      return [{ handle: outlet.handle, to: id, x1: from.cx, y1: from.cy, x2: to.cx, y2: to.cy }];
    });
  });

  const widestMove = subjects.reduce(
    (most, region) => Math.max(most, Math.abs(movedBy(region.years))),
    0,
  );

  const rows: TopicMapRow[] = [...subjects]
    .sort((a, b) => carried(b) - carried(a) || a.id - b.id)
    .map((region) => ({
      id: region.id,
      label: region.label,
      keywords: wordsOf(region),
      articles: carried(region),
      years: (region.years ?? []).map((entry) => ({
        year: entry.year,
        articles: entry.articles,
      })),
      direction: directionOf(region.years, region.articles),
      outlets: carriersOf(region),
      othersArticles: othersOf(region, carriersOf(region)),
      ...(region.family !== undefined ? { family: region.family } : {}),
      delta: movedBy(region.years),
      share: shareOf(movedBy(region.years), widestMove),
    }));

  const groups: TopicMapGroup[] = (map.families ?? [])
    .map((family) => {
      const held = rows.filter((row) => row.family === family.id);
      const articles = held.reduce((sum, row) => sum + row.articles, 0);
      return {
        id: family.id,
        label: family.label,
        articles,
        years: years.map((year) => ({
          year,
          articles: held.reduce(
            (sum, row) =>
              sum + (row.years.find((entry) => entry.year === year)?.articles ?? 0),
            0,
          ),
        })),
        direction: directionOf(
          years.map((year) => ({
            year,
            engagement: 0,
            articles: held.reduce(
              (sum, row) =>
                sum + (row.years.find((entry) => entry.year === year)?.articles ?? 0),
              0,
            ),
          })),
          articles,
        ),
        rows: held,
      };
    })
    .filter((group) => group.rows.length > 0)
    .sort((a, b) => b.articles - a.articles || a.id - b.id)
    .map((group) => ({ ...group, delta: movedBy(group.years), share: 0 }));

  // A family is read against the other families, a subject against the other
  // subjects: each level has its own scale, or the subjects' bars would all
  // be stubs beside the families'.
  const widestFamily = groups.reduce((most, group) => Math.max(most, Math.abs(group.delta)), 0);
  for (const group of groups) group.share = shareOf(group.delta, widestFamily);

  // The figure states the year it is showing: the articles that year held,
  // and the subjects it carried at all.
  return {
    articles:
      only === undefined
        ? map.articles
        : subjects.reduce((sum, region) => sum + carried(region), 0),
    regions: subjects.length,
    years,
    dots,
    links,
    marks,
    ties,
    rows,
    groups,
    ...(map.holders === undefined ? {} : { holders: map.holders }),
  };
};
