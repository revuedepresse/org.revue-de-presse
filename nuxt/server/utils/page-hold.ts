import { CLOSED_DAY_MAX_AGE, OPEN_DAY_MAX_AGE, dayIsClosed } from './freshness';

export interface RenderedReading {
  /** The day shown, as YYYY-MM-DD. */
  day: string;
  /** Whether the page has that day's posts to show. */
  complete: boolean;
}

// Pages that follow the moment, answer one person, or are not for readers.
const NEVER_HELD = [/^(?:\/fr-FR)?\/en-direct(?:\/|$)/, /^\/en-US\/live(?:\/|$)/, /^\/studio(?:\/|$)/, /^\/bluesky-callback(?:\/|$)/];

// A page whose address says which day or which year it shows, where `/` only
// ever shows the latest.
const NAMES_ITS_DAY = /^\/(?:fr-FR|en-US)\/(?:\d{4}-\d{2}-\d{2}|revue-de-l-annee-\d{4}|year-in-review-\d{4})(?:\/|$)/;

const secondsToMidnight = (nowMs: number): number => {
  const end = new Date(nowMs);
  end.setUTCHours(24, 0, 0, 0);

  return Math.floor((end.getTime() - nowMs) / 1000);
};

/**
 * How long the edge may keep a rendered page, or undefined to keep none.
 *
 * A closed day or year, at an address of its own, is kept until the next
 * deploy empties the edge: the layout brings its calendar up to date in the
 * browser. Anything else goes at midnight UTC, when the home page's day and
 * the recent days move on.
 */
export function pageHoldFor(
  { path, status, reading }: { path: string; status: number; reading?: RenderedReading },
  nowMs: number = Date.now(),
): string | undefined {
  const pathname = path.split('?')[0] ?? '';
  if (status !== 200 || NEVER_HELD.some((kept) => kept.test(pathname))) return undefined;
  if (reading !== undefined && !reading.complete) return undefined;

  const left = secondsToMidnight(nowMs);
  const fresh = Math.min(OPEN_DAY_MAX_AGE, left);

  if (reading !== undefined && dayIsClosed(reading.day, nowMs) && NAMES_ITS_DAY.test(pathname)) {
    return `public, durable, s-maxage=${left}, stale-while-revalidate=${CLOSED_DAY_MAX_AGE}`;
  }

  const settled = reading === undefined || dayIsClosed(reading.day, nowMs);
  const stale = settled ? left - fresh : 0;

  return `public, durable, s-maxage=${fresh}, stale-while-revalidate=${stale}`;
}
