import { setResponseHeader } from 'h3';
import { messageOf, statusOf } from '../utils/upstream';
import { BRIEF_CACHE_CONTROL, cacheControlFor } from '../utils/freshness';
import {
  PUBLISHER_LIST_IDS,
  isKnownPublisherListId,
  publisherListFromKnownId,
  uidForList, isDefaultList } from '../../utils/publisher-lists';
import { dayIsReal } from '../../utils/addresses';
import { RANKINGS, isRanking } from '../../utils/rankings';
import { getApiToken, refreshApiToken } from '../utils/apiToken';
import { logger } from '../utils/logger';

const log = logger.child({ route: '/api/highlights' });

// Browser → Nitro → API Platform upstream proxy. Mints a short-lived bearer
// via POST /api/token and forwards GET /api/highlights with Authorization: Bearer.
// Adapter at the bottom converts JSON-LD/Hydra response back to the legacy
// { aggregates, statuses, version } shape so useHighlights stays unchanged.

type HydraHighlight = {
  '@id': string;
  publicationId: string;
  screenName: string;
  avatarUrl?: string | null;
  text: string;
  reposts: number;
  likes: number;
  replies?: number;
  date: string;
  url: string;
  // Where the post's link card points, and the headline it shows. Most
  // posts name no address in their text and carry the article here.
  linkUrl?: string | null;
  linkTitle?: string | null;
  // What the post was captured with. Read as it arrived rather than trusted:
  // the members say what the API names, not what it promises.
  illustrations?: unknown[] | null;
};

type HydraCollection<T> = {
  '@context': string;
  '@id': string;
  '@type': 'hydra:Collection' | 'Collection';
  'hydra:totalItems'?: number;
  totalItems?: number;
  'hydra:member'?: T[];
  member?: T[];
};

// The publisher lists and rankings this proxy accepts are the site's own,
// imported from utils/ rather than restated here: a list the calendar offers
// but the proxy rejects, or a ranking the picker shows and the proxy 400s on,
// is a drift this import makes impossible.
//
// `fr` is the API default, so it is never forwarded: that keeps this proxy
// compatible with API releases that predate the `list` parameter.
// `fr-coop-medias` ranks the members of either list together, each post once.
// A ranking is forwarded only when asked for, so the API's configured default
// applies otherwise.

const MOST_DAYS = 31;

const spansDays = (from: unknown, to: unknown): boolean => {
  if (typeof from !== 'string' || typeof to !== 'string') return false;
  if (!dayIsReal(from) || !dayIsReal(to)) return false;

  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  return days >= 0 && days < MOST_DAYS;
};

export default defineEventHandler(async (event) => {
  const { startDate, endDate, list, ranking } = getQuery(event) as Record<string, string | undefined>;
  if (!startDate || !endDate) {
    throw createError({
      statusCode: 400,
      statusMessage: 'startDate and endDate query params are required',
    });
  }
  if (!spansDays(startDate, endDate)) {
    throw createError({
      statusCode: 400,
      statusMessage: `startDate and endDate must be days, at most ${MOST_DAYS} apart`,
    });
  }
  if (ranking !== undefined && !isRanking(ranking)) {
    throw createError({
      statusCode: 400,
      statusMessage: `ranking must be one of ${RANKINGS.join(', ')}`,
    });
  }
  if (list !== undefined && !isKnownPublisherListId(list)) {
    throw createError({
      statusCode: 400,
      statusMessage: `list must be one of ${PUBLISHER_LIST_IDS.join(', ')}`,
    });
  }

  const config = useRuntimeConfig();
  if (!config.apiBaseUrl) {
    log.error('NUXT_API_BASE_URL is not configured');
    throw createError({
      statusCode: 500,
      statusMessage: 'NUXT_API_BASE_URL is not configured',
    });
  }

  const url = new URL('/api/highlights', config.apiBaseUrl as string);
  url.searchParams.set('distinctSources', '1');
  url.searchParams.set('includeRetweets', '0');
  url.searchParams.set('excludeMedia', '1');
  url.searchParams.set('startDate', startDate);
  url.searchParams.set('endDate', endDate);
  url.searchParams.set('itemsPerPage', '10');
  // The French media are what the API ranks without being asked, so only the
  // other lists are named — by uid, which is how the API is asked for a list.
  const asked = list === undefined ? undefined : publisherListFromKnownId(list);
  if (asked !== undefined && !isDefaultList(asked)) {
    url.searchParams.set('list', uidForList(asked));
  }
  if (ranking !== undefined) {
    url.searchParams.set('ranking', ranking);
  }

  // Said by the API with each reading, so it is always the one that answered.
  let version: string | undefined;

  const callOnce = async (token: string) =>
    $fetch<HydraCollection<HydraHighlight>>(url.toString(), {
      headers: { authorization: `Bearer ${token}`, accept: 'application/ld+json' },
      onResponse: ({ response }) => {
        version = response.headers.get('x-api-version') ?? undefined;
      },
    });

  const read = async (): Promise<HydraCollection<HydraHighlight>> => {
    try {
      return await callOnce(await getApiToken());
    } catch (err: unknown) {
      if (statusOf(err) !== 401) throw err;
      log.info({ startDate, endDate }, 'upstream highlights returned 401 — refreshing token');
      return callOnce(await refreshApiToken());
    }
  };

  let body: HydraCollection<HydraHighlight>;
  try {
    body = await read();
  } catch (err: unknown) {
    const status = statusOf(err);
    log.warn(
      { startDate, endDate, status, err: messageOf(err) },
      'upstream highlights fetch failed',
    );
    throw createError({
      statusCode: status !== undefined && status >= 500 ? status : 502,
      statusMessage: 'Upstream highlights fetch failed',
    });
  }

  // A settled day cannot change again, so the edge may keep it and a crawler
  // walking the archive stops turning one pass into thousands of upstream
  // calls. Today's reading is still being measured, so it is held briefly.
  // So is a settled day without posts, which may be a fault upstream.
  const reading = adaptHydraToLegacyShape(body, version);
  if (startDate === endDate) {
    const cacheControl = reading.statuses.length > 0 ? cacheControlFor(startDate) : BRIEF_CACHE_CONTROL;
    setResponseHeader(event, 'cache-control', cacheControl);
    setResponseHeader(event, 'netlify-cdn-cache-control', cacheControl);
  }

  return reading;
});

const legacyStatusOf = (h: HydraHighlight) => ({
  screen_name: h.screenName,
  publication_id: h.publicationId,
  url: h.url,
  avatar_url: h.avatarUrl ?? null,
  text: h.text,
  reposts: h.reposts,
  likes: h.likes,
  replies: h.replies ?? 0,
  date: h.date,
  link_url: h.linkUrl ?? null,
  link_title: h.linkTitle ?? null,
  illustrations: Array.isArray(h.illustrations) ? h.illustrations : null,
});

type LegacyStatus = ReturnType<typeof legacyStatusOf>;

function adaptHydraToLegacyShape(body: HydraCollection<HydraHighlight>, version?: string): {
  aggregates: never[];
  statuses: (LegacyStatus & { status: LegacyStatus })[];
  version?: string;
} {
  const members = body['hydra:member'] ?? body.member ?? [];

  return {
    aggregates: [],
    statuses: members.map((h) => {
      const status = legacyStatusOf(h);
      // Legacy parity: client code may access status.status (self-reference).
      return { ...status, status };
    }),
    ...(version === undefined ? {} : { version }),
  };
}
