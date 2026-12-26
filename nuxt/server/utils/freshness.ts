// How long a day's reading may be held. A day that has closed cannot change
// again; today's is still being measured.
export const CLOSED_DAY_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
export const OPEN_DAY_MAX_AGE = 60 * 15; // 15 minutes

// An hour of grace after midnight UTC: the last posts of a day are still
// being collected and ranked when the date rolls over.
export const dayIsClosed = (day: string, nowMs: number = Date.now()): boolean => {
  const end = new Date(`${day}T00:00:00.000Z`);
  end.setUTCDate(end.getUTCDate() + 1);
  return nowMs > end.getTime() + 60 * 60 * 1000;
};

export const cacheControlFor = (day: string, nowMs: number = Date.now()): string => {
  const maxAge = dayIsClosed(day, nowMs) ? CLOSED_DAY_MAX_AGE : OPEN_DAY_MAX_AGE;
  return `public, max-age=${maxAge}, s-maxage=${maxAge}`;
};
