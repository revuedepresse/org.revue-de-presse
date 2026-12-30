// The level above a subject: a family of subjects that sit together on the
// map.
//
// Fifty-three dots is a year read one subject at a time. A family is the
// neighbourhood around a subject, and it is read off the map rather than off
// the words: the projection already put "Gaza", "Iran" and "Russie" beside
// one another, so grouping by where the subjects landed gives a family that
// holds together on screen as well as in meaning. A family found in the
// embedding instead could scatter its members across the drawing, and a ring
// drawn round them would cover everything.

import type { Clusterer } from './ports/clustering';
import { stemOf } from './topic-labels';

// Twelve over about fifty subjects: four or five each, fine enough that a
// family still names something.
export const FAMILY_COUNT = 12;

const unitScale = (values: number[]): ((value: number) => number) => {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const span = high - low;
  return (value: number) => (span === 0 ? 0.5 : (value - low) / span);
};

// Where each region sits, on a unit square: the mean of the articles it
// holds. A region no article landed in has no place of its own and takes the
// middle, rather than dragging the scale towards a corner.
export const regionCentres = (
  positions: [number, number][],
  assignment: number[],
  count: number,
): [number, number][] => {
  const sums = Array.from({ length: count }, () => ({ x: 0, y: 0, held: 0 }));
  assignment.forEach((region, index) => {
    const point = positions[index];
    const sum = sums[region];
    if (!point || !sum) return;
    sum.x += point[0];
    sum.y += point[1];
    sum.held += 1;
  });

  const held = sums.filter((sum) => sum.held > 0);
  const scaleX = unitScale(held.map((sum) => sum.x / sum.held));
  const scaleY = unitScale(held.map((sum) => sum.y / sum.held));

  return sums.map((sum) =>
    sum.held === 0
      ? ([0.5, 0.5] as [number, number])
      : ([scaleX(sum.x / sum.held), scaleY(sum.y / sum.held)] as [number, number]),
  );
};

// Which family each region belongs to, grouped by where the regions sit.
export const familyOfRegion = (
  places: [number, number][],
  count: number,
  clusterer: Clusterer,
): number[] => {
  if (places.length === 0) return [];
  const { assignment } = clusterer.cluster(places, {
    k: Math.min(count, places.length),
    seed: 1,
  });
  return assignment;
};

export type FamilyNaming = {
  // Every word the subjects carry, the family's own included. A family
  // named after one of its subjects repeats a row of its own table and
  // says nothing about the seven others under it; named after another
  // family's subject, it sends the reader to the wrong place.
  taken: string[];
  // The subject that carried most of each family, for a family whose
  // every word is spoken for: better a name read twice than none.
  leading: string[];
};

// A word made from a thing rather than the thing: "russe" names no family
// that "Russie" or "Poutine" would not name better.
const ADJECTIVE = /(?:ique|ale|aux|ien|ienne|ais|aise|ois|oise|usse|elle|if|ive|eur|euse|ème|al|el)$/;

export const familyLabels = (
  vetted: string[][],
  { taken, leading }: FamilyNaming,
): string[] => {
  const spoken = new Set(taken.map((word) => stemOf(word.toLowerCase())));
  const used = new Set<string>();

  return vetted.map((words, id) => {
    const open = words.filter((word) => {
      const stem = stemOf(word.toLowerCase());
      return !used.has(stem) && !spoken.has(stem);
    });
    // Things before the words made from them, each keeping its own rank.
    const word = open.find((entry) => !ADJECTIVE.test(entry)) ?? open[0] ?? leading[id] ?? '';
    used.add(stemOf(word.toLowerCase()));
    return word;
  });
};

