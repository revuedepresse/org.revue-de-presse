import { OPEN_DAY_MAX_AGE, dayIsClosed } from './freshness';

export interface RenderedReading {
  /** The day shown, as YYYY-MM-DD. */
  day: string;
  /** Whether the page has that day's posts to show. */
  complete: boolean;
}

// Pages that follow the moment, answer one person, or are not for readers.
const NEVER_HELD = [/^(?:\/fr-FR)?\/en-direct(?:\/|$)/, /^\/en-US\/live(?:\/|$)/, /^\/studio(?:\/|$)/, /^\/bluesky-callback(?:\/|$)/];

const secondsToMidnight = (nowMs: number): number => {
  const end = new Date(nowMs);
  end.setUTCHours(24, 0, 0, 0);

  return Math.floor((end.getTime() - nowMs) / 1000);
};

/**
 * How long the edge may keep a rendered page, or undefined to keep none.
 *
 * Never past midnight UTC: the home page's day, the calendar's today and the
 * recent days all move on then.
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
  const settled = reading === undefined || dayIsClosed(reading.day, nowMs);
  const stale = settled ? left - fresh : 0;

  return `public, durable, s-maxage=${fresh}, stale-while-revalidate=${stale}`;
}
