// Assembles the constellation artifact: one layout per list, two years of
// nodes and edges over it.
//
// Pure. The generator reads the snapshots and calls this; nothing here
// touches a file, so the whole shape is testable without a snapshot tree.

import { PUBLISHER_LIST_IDS, type PublisherListId } from './publisher-lists';
import type { SnapshotRecord } from './year-review';
import { withinSharedWindow } from './year-review-comparison';
import {
  type ConstellationEdge,
  edgesOf,
  profilesFor,
} from './year-review-constellation';
import { type Placed, anchoredLayout } from './year-review-constellation-layout';

export const CONSTELLATION_BOX = { width: 800, height: 520 };

export type ConstellationNode = { handle: string; appearances: number };

export type ConstellationYear = {
  year: number;
  nodes: ConstellationNode[];
  edges: ConstellationEdge[];
};

export type ConstellationList = {
  list: PublisherListId;
  collected: boolean;
  width: number;
  height: number;
  placed: Placed[];
  years: [ConstellationYear, ConstellationYear];
};

export type Constellation = {
  years: [number, number];
  lists: ConstellationList[];
};

export type ConstellationDays = { day: string; records: SnapshotRecord[] }[];

export type ConstellationInput = {
  years: [number, number];
  days: Record<PublisherListId, Record<number, ConstellationDays>>;
};

// A medium's presence, counted the way the standings count it: one per day it
// appears, not one per post.
const appearancesOf = (days: ConstellationDays): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const { records } of withinSharedWindow(days)) {
    for (const handle of new Set(records.map((record) => record.screen_name))) {
      counts.set(handle, (counts.get(handle) ?? 0) + 1);
    }
  }
  return counts;
};

const yearOf = (year: number, days: ConstellationDays): ConstellationYear => {
  const profiles = profilesFor(days);
  const appearances = appearancesOf(days);
  return {
    year,
    nodes: [...profiles.keys()]
      .sort()
      .map((handle) => ({ handle, appearances: appearances.get(handle) ?? 0 })),
    edges: edgesOf(profiles),
  };
};

export const buildConstellation = (input: ConstellationInput): Constellation => ({
  years: input.years,
  lists: PUBLISHER_LIST_IDS.map((list) => {
    const [earlier, later] = input.years;
    const years: [ConstellationYear, ConstellationYear] = [
      yearOf(earlier, input.days[list]?.[earlier] ?? []),
      yearOf(later, input.days[list]?.[later] ?? []),
    ];

    // One layout over the union of both years' media and both years' edges, so
    // a medium keeps its place when the year changes.
    const handles = [...new Set(years.flatMap((y) => y.nodes.map((n) => n.handle)))].sort();
    const pooled = [...years[0].edges, ...years[1].edges];

    return {
      list,
      collected: handles.length > 0,
      width: CONSTELLATION_BOX.width,
      height: CONSTELLATION_BOX.height,
      placed: anchoredLayout({ handles, edges: pooled, ...CONSTELLATION_BOX }),
      years,
    };
  }),
});
