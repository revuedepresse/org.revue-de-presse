// The map is built with more than it is read with. The generator keeps the
// terms a region was clustered on, the entities it named and a headline per
// region and per year — none of which any page renders — and sending them
// made the drawing's data 93 KB where 34 KB is read.
//
// This is that reading: the fields the drawing and the table are made of, and
// nothing else. The whole map stays assignable to it, so the generator and
// the tests go on working with the full shape.

import type { MapOutlet, TopicFamily, TopicMap } from './topic-map';

export type ReadYear = { year: number; articles: number };

export type ReadRegion = {
  id: number;
  label: string;
  // The three words the subject was clustered on: what a publication is
  // matched against when a reader opens it.
  terms?: string[];
  articles: number;
  x: number;
  y: number;
  family?: number;
  outlets?: { handle: string; articles: number; years?: ReadYear[] }[];
  // How many distinct titles carried it, where the record can say.
  carriers?: number;
  years?: ReadYear[];
};

import type { MediaHolder } from './media-holders';

export type ReadEdge = { from: number; to: number; shared: string[] };

export type ReadMap = {
  articles: number;
  regions: ReadRegion[];
  edges: ReadEdge[];
  outlets?: MapOutlet[];
  families?: TopicFamily[];
  holders?: MediaHolder[];
};

const yearAsRead = (year: ReadYear): ReadYear => ({
  year: year.year,
  articles: year.articles,
});

export const asRead = (map: TopicMap): ReadMap => ({
  articles: map.articles,
  ...(map.holders === undefined ? {} : { holders: map.holders }),
  regions: map.regions.map((region) => ({
    id: region.id,
    label: region.label,
    ...(region.terms && region.terms.length > 0 ? { terms: region.terms.slice(0, 3) } : {}),
    articles: region.articles,
    x: region.x,
    y: region.y,
    ...(region.family !== undefined ? { family: region.family } : {}),
    ...(region.carriers !== undefined ? { carriers: region.carriers } : {}),
    ...(region.outlets
      ? {
          outlets: region.outlets.map((outlet) => ({
            handle: outlet.handle,
            articles: outlet.articles,
            ...(outlet.years ? { years: outlet.years.map(yearAsRead) } : {}),
          })),
        }
      : {}),
    ...(region.years ? { years: region.years.map(yearAsRead) } : {}),
  })),
  edges: map.edges.map((edge) => ({ from: edge.from, to: edge.to, shared: edge.shared })),
  ...(map.outlets
    ? {
        outlets: map.outlets.map((outlet) => ({
          handle: outlet.handle,
          articles: outlet.articles,
          ...(outlet.avatar ? { avatar: outlet.avatar } : {}),
          x: outlet.x,
          y: outlet.y,
          regions: outlet.regions,
          ...(outlet.years ? { years: outlet.years.map(yearAsRead) } : {}),
        })),
      }
    : {}),
  ...(map.families ? { families: map.families } : {}),
});
