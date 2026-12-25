// Turns the constellation artifact into what the figure renders.
//
// Both years travel together: the component toggles between them without
// fetching, which is what lets the frame visibly hold still across the switch.

import type { YearReviewVariant } from './addresses';
import type {
  Constellation,
  ConstellationList,
  ConstellationYear,
} from './year-review-constellation-artifact';

export type ConstellationNodeVM = {
  handle: string;
  x: number;
  y: number;
  r: number;
  inYear: [boolean, boolean];
  appearances: [string, string];
};

export type ConstellationEdgeVM = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  weight: number;
  inYear: [boolean, boolean];
};

export type ConstellationRowVM = {
  label: string;
  value: string;
  neighbours: string;
};

export type ConstellationViewModel = {
  figureId: string;
  heading: string;
  note: string;
  years: [string, string];
  width: number;
  height: number;
  nodes: ConstellationNodeVM[];
  edges: ConstellationEdgeVM[];
  rowHeading: string;
  valueHeading: string;
  neighboursHeading: string;
  rows: ConstellationRowVM[];
  absent?: string;
};

const MIN_RADIUS = 5;
const MAX_RADIUS = 22;

// French thousands, fixed rather than Intl-at-render, so the server and the
// browser cannot disagree about the same number.
const number = (value: number): string =>
  Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');

// Area, not radius, carries the comparison: a medium with four times the
// appearances should look four times as big, and doubling the radius
// quadruples the area.
const radiusFor = (appearances: number, max: number): number => {
  if (max <= 0) return MIN_RADIUS;
  const scaled = Math.sqrt(Math.max(appearances, 0) / max);
  return Math.round((MIN_RADIUS + (MAX_RADIUS - MIN_RADIUS) * scaled) * 100) / 100;
};

const presenceIn = (year: ConstellationYear): Map<string, number> =>
  new Map(year.nodes.map((node) => [node.handle, node.appearances]));

const edgeKey = (a: string, b: string): string => [a, b].sort().join('\u0000');

export const yearReviewConstellationViewModel = (
  constellation: Constellation,
  variant: YearReviewVariant,
): ConstellationViewModel | undefined => {
  const entry: ConstellationList | undefined = constellation.lists.find(
    (candidate) => candidate.list === variant.list,
  );
  if (!entry) return undefined;

  const [earlier, later] = constellation.years;
  const years: [string, string] = [String(earlier), String(later)];
  const base = {
    figureId: `year-review-constellation-${entry.list}`,
    heading: 'Constellation des médias',
    note:
      `Chaque média est un point, relié à ceux qui ont couvert les mêmes sujets. ` +
      `Les points ne bougent pas d’une année à l’autre : seules leur taille et ` +
      `leurs liaisons changent.`,
    years,
    width: entry.width,
    height: entry.height,
    rowHeading: 'Média',
    valueHeading: 'Présences',
    neighboursHeading: 'Sujets partagés avec',
  };

  if (!entry.collected) {
    return {
      ...base,
      nodes: [],
      edges: [],
      rows: [],
      absent: `Cette liste n’a pas été collectée sur les deux années comparées.`,
    };
  }

  const presence = [presenceIn(entry.years[0]), presenceIn(entry.years[1])] as const;
  const max = Math.max(
    ...entry.years.flatMap((year) => year.nodes.map((node) => node.appearances)),
    0,
  );
  const at = new Map(entry.placed.map((placed) => [placed.handle, placed]));

  const nodes: ConstellationNodeVM[] = entry.placed.map((placed) => {
    const counts: [number, number] = [
      presence[0].get(placed.handle) ?? 0,
      presence[1].get(placed.handle) ?? 0,
    ];
    return {
      handle: placed.handle,
      x: placed.x,
      y: placed.y,
      // The radius is the larger of the two years, so a medium never grows
      // out of its own collision circle when the year changes.
      r: radiusFor(Math.max(...counts), max),
      inYear: [counts[0] > 0, counts[1] > 0],
      appearances: [number(counts[0]), number(counts[1])],
    };
  });

  const inYearByEdge = new Map<string, [boolean, boolean]>();
  entry.years.forEach((year, index) => {
    for (const edge of year.edges) {
      const key = edgeKey(edge.a, edge.b);
      const flags = inYearByEdge.get(key) ?? [false, false];
      flags[index] = true;
      inYearByEdge.set(key, flags);
    }
  });

  const edges: ConstellationEdgeVM[] = [];
  const weights = new Map<string, number>();
  for (const year of entry.years) {
    for (const edge of year.edges) weights.set(edgeKey(edge.a, edge.b), edge.weight);
  }
  for (const [key, inYear] of inYearByEdge) {
    const [a, b] = key.split('\u0000') as [string, string];
    const from = at.get(a);
    const to = at.get(b);
    if (!from || !to) continue;
    edges.push({
      x1: from.x,
      y1: from.y,
      x2: to.x,
      y2: to.y,
      weight: weights.get(key) ?? 0,
      inYear,
    });
  }

  const neighboursOf = (handle: string): string[] =>
    [...inYearByEdge.keys()]
      .map((key) => key.split('\u0000') as [string, string])
      .filter(([a, b]) => a === handle || b === handle)
      .map(([a, b]) => (a === handle ? b : a))
      .sort();

  const rows: ConstellationRowVM[] = nodes.map((node) => {
    const neighbours = neighboursOf(node.handle);
    return {
      label: node.handle,
      value: `${node.appearances[0]} / ${node.appearances[1]}`,
      neighbours: neighbours.length > 0 ? neighbours.join(', ') : 'aucun',
    };
  });

  return { ...base, nodes, edges, rows };
};
