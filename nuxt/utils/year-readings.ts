// The three readings the year review holds, in the order the tabs show them.
// The first is what a reader lands on, and what an address naming anything
// else falls back to.
export const READINGS = ['chronologie', 'carte', 'sujets'] as const;

export type Reading = (typeof READINGS)[number];

const isReading = (value: string): value is Reading =>
  (READINGS as readonly string[]).includes(value);

export const readingFromQuery = (value: unknown): Reading => {
  const named = Array.isArray(value) ? value[0] : value;
  return typeof named === 'string' && isReading(named) ? named : READINGS[0];
};
