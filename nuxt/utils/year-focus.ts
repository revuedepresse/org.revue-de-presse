// Reading the years as an accumulation rather than as an alternation.
//
// Playing one year after the other showed each of them, but never what they
// come to together: the figure blinked between two states and the reader
// did the adding. Cumulating walks the other way — the first year alone,
// then the first with the second laid on top of it — so the last step is the
// whole review and every step before it is part of that total.
export type CumulativeStep = {
  // The year to read alone, or nothing at all for every year at once.
  only: number | undefined;
  // The step the walk ends on. The total is the step before it as well, so
  // that it is held for a beat rather than flashing by.
  last: boolean;
};

export const cumulativeWalk = (years: number[]): CumulativeStep[] => {
  if (years.length === 0) return [];
  return [
    ...years.slice(0, -1).map((year) => ({ only: year, last: false })),
    { only: undefined, last: false },
    { only: undefined, last: true },
  ];
};
