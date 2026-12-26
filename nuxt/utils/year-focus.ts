// Which year the figure shows next when the two are played one after the
// other. Both years at once is where the loop starts, not a third step: a
// reader who presses play is asking to compare the two, and the pair of them
// would read as a pause in the middle of it.
export const nextYear = (current: number | undefined, years: number[]): number | undefined => {
  const first = years[0];
  if (current === undefined) return first;
  const at = years.indexOf(current);
  if (at < 0) return first;
  return years[(at + 1) % years.length];
};
