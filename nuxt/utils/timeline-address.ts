// The period of the timeline a reader is on, written so it can be sent.
//
// A week is named by the Monday it starts on and a month by the month, which
// is what the artifact already carries: locale-free, and the same string
// whichever edition is reading it.

const WEEK = /^\d{4}-\d{2}-\d{2}$/;
const MONTH = /^\d{4}-\d{2}$/;

export const periodKeyOf = (period: { grain: string; start: string }): string =>
  period.grain === 'month' ? period.start.slice(0, 7) : period.start;

const real = (key: string): boolean => {
  const [year, month, day] = key.split('-').map(Number);
  if (year === undefined || month === undefined || month < 1 || month > 12) return false;
  if (day === undefined) return true;

  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

/** The period an address names, or undefined when it names none we can read. */
export const periodFromQuery = (value: unknown): string | undefined => {
  const named = Array.isArray(value) ? value[0] : value;
  if (typeof named !== 'string') return undefined;
  if (!WEEK.test(named) && !MONTH.test(named)) return undefined;

  return real(named) ? named : undefined;
};
