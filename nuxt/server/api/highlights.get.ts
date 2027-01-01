import { setResponseHeader } from 'h3';
import { ONE_SHORT_TRY, isTrouble, messageOf, statusOf } from '../utils/upstream';
import { BRIEF_CACHE_CONTROL, STAND_IN_CACHE_CONTROL, cacheControlFor } from '../utils/freshness';
import {
  PUBLISHER_LIST_IDS,
  isKnownPublisherListId,
  publisherListFromKnownId,
  uidForList, isDefaultList } from '../../utils/publisher-lists';
import { dayIsReal } from '../../utils/addresses';
import { RANKINGS, isRanking } from '../../utils/rankings';
import { getApiToken, refreshApiToken } from '../utils/apiToken';
import { brieflyHeld } from '../utils/briefly-held';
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
const MOST_READINGS = 200;

type Reading = {
  body: HydraCollection<HydraHighlight>;
  // Said by the API with each reading, so it is always the one that answered.
  version?: string;
  // An earlier answer, given because the API could not give one now.
  standIn?: true;
};

// A page rendered here asks without passing through the edge, so the readings
// it asks for are shared here too.
const readings = brieflyHeld<Reading>({ forMs: 60_000, most: MOST_READINGS });

// The last answer to each address, for when the API is in trouble. Held like
// any other, so that an API in trouble is asked once a minute, not by everyone.
const lastGood = new Map<string, Reading>();

const remember = (address: string, reading: Reading): void => {
  lastGood.delete(address);
  lastGood.set(address, reading);
  const [oldest] = lastGood.keys();
  if (lastGood.size > MOST_READINGS && oldest !== undefined) lastGood.delete(oldest);
};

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

  const callOnce = async (token: string): Promise<Reading> => {
    let version: string | undefined;
    const body = await $fetch<HydraCollection<HydraHighlight>>(url.toString(), {
      headers: { authorization: `Bearer ${token}`, accept: 'application/ld+json' },
      ...ONE_SHORT_TRY,
      onResponse: ({ response }) => {
        version = response.headers.get('x-api-version') ?? undefined;
      },
    });

    return { body, version };
  };

  const read = async (): Promise<Reading> => {
    try {
      return await callOnce(await getApiToken());
    } catch (err: unknown) {
      if (statusOf(err) !== 401) throw err;
      log.info({ startDate, endDate }, 'upstream highlights returned 401 — refreshing token');
      return callOnce(await refreshApiToken());
    }
  };

  const address = url.toString();
  const readOrStandIn = async (): Promise<Reading> => {
    try {
      const reading = await read();
      remember(address, reading);

      return reading;
    } catch (err: unknown) {
      const earlier = lastGood.get(address);
      const status = statusOf(err);
      if (earlier === undefined || !isTrouble(status)) throw err;
      log.warn({ startDate, endDate, status, err: messageOf(err) }, 'upstream in trouble — giving the last reading');

      return { ...earlier, standIn: true };
    }
  };

  let answered: Reading | undefined;
  try {
    answered = await readings(address, readOrStandIn);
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
  const reading = adaptHydraToLegacyShape(answered?.body ?? {}, answered?.version);
  if (startDate === endDate) {
    const settledOrBrief = reading.statuses.length > 0 ? cacheControlFor(startDate) : BRIEF_CACHE_CONTROL;
    const cacheControl = answered?.standIn ? STAND_IN_CACHE_CONTROL : settledOrBrief;
    setResponseHeader(event, 'cache-control', cacheControl);
    setResponseHeader(event, 'netlify-cdn-cache-control', `${cacheControl}, durable`);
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

function adaptHydraToLegacyShape(body: Partial<HydraCollection<HydraHighlight>>, version?: string): {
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
