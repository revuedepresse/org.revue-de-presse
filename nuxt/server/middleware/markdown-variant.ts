// Serves the Markdown variant of a dated page: the same day's top 10 as the
// HTML page, rendered for an agent rather than a browser.
//
//   /2026-12-11/actualites-du-jeudi-11-decembre-2026.md
//   /2026-12-11/actualites-du-jeudi-11-decembre-2026/medias-societaires-coop-medias.md
//   /2026-12-11/actualites-du-jeudi-11-decembre-2026/premiere-mesure.md
//
// Middleware, not a server route, and that is load-bearing: a Nitro route at
// this path would take precedence over the Nuxt page and the HTML version
// would stop rendering. Middleware returns undefined for everything that is
// not a `.md` address, leaving those requests to Nuxt untouched.

import { defineEventHandler, setResponseHeader, setResponseStatus } from 'h3';
import {
  MARKDOWN_CONTENT_TYPE,
  canonicalForMarkdown,
  canonicalForYearReview,
  datedPathIsWellFormed,
  parseDatedPath,
  parseYearReviewPath,
  type DayVariant,
  type YearReviewVariant,
} from '../../utils/addresses';
import { listOfReviewAt } from '../../utils/year-review-read';
import { isYearReviewAvailable } from '../../utils/year-reviews';
import { renderYearReviewMarkdown } from '../../utils/year-review-markdown';
import { readYearReviewBundle } from '../utils/year-review-bundle';
import { renderMarkdownDigest, type DigestPost } from '../../utils/markdown-digest';
import { fetchDigestPosts } from '../utils/highlights';
import { CLOSED_DAY_MAX_AGE, OPEN_DAY_MAX_AGE, dayIsClosed as isClosed } from '../utils/freshness';
import { brieflyHeld } from '../utils/briefly-held';
import { logger } from '../utils/logger';

const log = logger.child({ middleware: 'markdown-variant' });

// An address answers the same whatever query it carries, and each query is a
// miss for the edge in front.
const digests = brieflyHeld<DigestPost[]>({ forMs: 60_000, most: 200 });

// How long a rendered day may be reused. A day that has closed cannot change,
// so it is cached for a long time; yesterday's and today's are still moving.
// Both are shorter than "forever" on purpose: there is no purge hook here, and
// an upstream correction to a closed day has to be able to reach readers.

// The reading a Markdown address names, or undefined when the address is not
// one. From the path: the query spelling is retired and redirected first.
export const variantForMarkdownPath = (pathname: string): DayVariant | undefined => {
  const parsed = parseDatedPath(pathname);
  if (!parsed || !parsed.markdown) return undefined;
  return { day: parsed.day, list: parsed.list, ranking: parsed.ranking };
};

export { dayIsClosed } from '../utils/freshness';

// A year that has ended cannot change; one still collecting can, until it
// closes. The same two windows the dated digests use, for the same reason:
// there is no purge hook here, so "forever" would outlive a correction.
const serveYearReview = async (
  event: Parameters<typeof getQuery>[0],
  pathname: string,
  year: number,
) => {
  const list = listOfReviewAt(pathname, getQuery(event).liste);
  const variant: YearReviewVariant = { year, list };

  const notFound = () => {
    setResponseStatus(event, 404);
    setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8');
    setResponseHeader(event, 'cache-control', 'no-store');
    return `No year review at ${year} for ${list}\n`;
  };

  if (!isYearReviewAvailable(year, list)) return notFound();

  const bundle = await readYearReviewBundle(variant);
  if (!bundle) {
    log.warn({ year, list }, 'year-review bundle missing from the public assets');
    return notFound();
  }

  // ?classement= is deliberately not read: the review is computed on the
  // end-of-day ranking alone, so the parameter names a dimension this
  // representation does not have. Ignoring it is not the same as rejecting
  // the address, which is why this is not a 404.
  const closed = year < new Date().getUTCFullYear();
  const maxAge = closed ? CLOSED_DAY_MAX_AGE : OPEN_DAY_MAX_AGE;

  setResponseHeader(event, 'content-type', MARKDOWN_CONTENT_TYPE);
  setResponseHeader(event, 'link', `<${canonicalForYearReview(variant)}>; rel="canonical"`);
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);
  setResponseHeader(
    event,
    'netlify-cdn-cache-control',
    `public, s-maxage=${maxAge}, durable`,
  );

  return renderYearReviewMarkdown({ variant, bundle });
};

export default defineEventHandler(async (event) => {
  const path = event.path ?? '';
  const [pathname] = path.split('?');
  if (!pathname.endsWith('.md')) return;

  // The year review comes first: its paths are not dated addresses, so
  // parseDatedPath would hand them to Nuxt and the `.md` would 404.
  const year = parseYearReviewPath(pathname);
  if (year) {
    return await serveYearReview(event, pathname, year.year);
  }

  const parsed = parseDatedPath(pathname);
  // A `.md` that is not a dated address is not ours; let Nuxt answer it.
  if (!parsed || !parsed.markdown) return;

  if (!datedPathIsWellFormed(pathname)) {
    // The day and its French date suffix disagree — a hand-edited or stale
    // address. Say so rather than serve a day the URL does not name.
    setResponseStatus(event, 404);
    setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8');
    setResponseHeader(event, 'cache-control', 'no-store');
    return `No digest at ${pathname}\n`;
  }

  const config = useRuntimeConfig();
  const defaultRanking = (config.public?.defaultRanking as string) ?? undefined;

  const variant = variantForMarkdownPath(pathname);
  if (!variant) return;
  const list = variant.list;

  const apiBaseUrl = config.apiBaseUrl as string | undefined;
  if (!apiBaseUrl) {
    log.error('NUXT_API_BASE_URL is not configured');
    setResponseStatus(event, 503);
    setResponseHeader(event, 'cache-control', 'no-store');
    setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8');
    return 'The Markdown variant is unavailable: the site is not configured.\n';
  }

  const posts = await digests([parsed.day, list, variant.ranking ?? ''].join(' '), () =>
    fetchDigestPosts({
      apiBaseUrl,
      day: parsed.day,
      list,
      rankingQuery: variant.ranking,
      defaultRanking,
    }),
  );

  if (posts === undefined) {
    // Upstream could not be read. Answering 503 with no-store keeps a failed
    // read from being cached at the edge as though the day were empty — with a
    // 30-day TTL that would freeze an empty digest at a public address.
    setResponseStatus(event, 503);
    setResponseHeader(event, 'cache-control', 'no-store');
    setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8');
    return 'The digest for this day could not be read. Please retry.\n';
  }

  const maxAge =
    isClosed(parsed.day) && posts.length > 0 ? CLOSED_DAY_MAX_AGE : OPEN_DAY_MAX_AGE;

  setResponseHeader(event, 'content-type', MARKDOWN_CONTENT_TYPE);
  // The HTML page of the same day, list and ranking is authoritative. This is
  // what makes advertising these addresses in sitemap.xml safe: a crawler
  // reading one is told which representation to index.
  setResponseHeader(event, 'link', `<${canonicalForMarkdown(variant)}>; rel="canonical"`);
  setResponseHeader(event, 'cache-control', `public, max-age=${maxAge}, s-maxage=${maxAge}`);
  // Netlify's durable edge cache, so a crawler walking the archive does not
  // turn one pass into thousands of upstream calls. Ignored by any edge that
  // does not support it, which degrades to the Cache-Control above.
  setResponseHeader(event, 'netlify-cdn-cache-control', `public, s-maxage=${maxAge}, durable`);

  return renderMarkdownDigest({ variant, posts });
});
