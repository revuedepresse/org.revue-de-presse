// One day's top 10, fetched from the upstream API and mapped to the shape the
// Markdown renderer wants.
//
// The browser-facing proxy (server/api/highlights.get.ts) and the RSS plugin
// each build this call for their own caller. This module exists so the Markdown
// variant does not become a third hand-rolled copy of the upstream contract —
// the parameters below are the same ones the proxy sends, including the two
// rules that are easy to get wrong: the French media are never named (the API
// ranks them without being asked, which keeps us compatible with releases that
// predate `list`), and a ranking is sent only when it is not the API's own
// default.

import { getApiToken, refreshApiToken } from './apiToken';
import { ONE_SHORT_TRY, membersOf, messageOf, shapedLike, statusOf } from './upstream';
import { uidForList, isDefaultList } from '../../utils/publisher-lists';
import { logger } from './logger';
import type { DigestPost } from '../../utils/markdown-digest';
import type { PublisherListId } from '../../utils/publisher-lists';
import { requestedRanking } from '../../utils/rankings';

const log = logger.child({ util: 'highlights' });

type HydraHighlight = {
  publicationId?: string;
  screenName?: string;
  text?: string;
  reposts?: number;
  likes?: number;
  replies?: number;
  date?: string;
  url?: string;
};

export const buildHighlightsUrl = (opts: {
  apiBaseUrl: string;
  day: string;
  list: PublisherListId;
  // The site's ?classement= value, or undefined for the default ranking.
  rankingQuery?: string;
  defaultRanking?: string;
}): URL => {
  const url = new URL('/api/highlights', opts.apiBaseUrl);
  url.searchParams.set('distinctSources', '1');
  url.searchParams.set('includeRetweets', '0');
  url.searchParams.set('excludeMedia', '1');
  url.searchParams.set('startDate', opts.day);
  url.searchParams.set('endDate', opts.day);
  url.searchParams.set('itemsPerPage', '10');
  if (!isDefaultList(opts.list)) url.searchParams.set('list', uidForList(opts.list));
  const ranking = requestedRanking(opts.rankingQuery, opts.defaultRanking);
  if (ranking !== undefined) url.searchParams.set('ranking', ranking);
  return url;
};

export const mapToDigestPosts = (members: HydraHighlight[]): DigestPost[] =>
  members.map((h) => ({
    handle: h.screenName ?? '',
    text: h.text ?? '',
    url: h.url ?? '',
    reposts: h.reposts ?? 0,
    likes: h.likes ?? 0,
    replies: h.replies ?? 0,
    date: h.date,
  }));

// Returns the day's posts, or undefined when the upstream could not be read.
// Undefined and "an empty day" are deliberately different: a caller must not
// cache a failure as though the day were genuinely empty.
export const fetchDigestPosts = async (opts: {
  apiBaseUrl: string;
  day: string;
  list: PublisherListId;
  rankingQuery?: string;
  defaultRanking?: string;
}): Promise<DigestPost[] | undefined> => {
  const url = buildHighlightsUrl(opts);

  const callOnce = async (token: string): Promise<unknown> =>
    $fetch<unknown>(url.toString(), {
      headers: { authorization: `Bearer ${token}`, accept: 'application/ld+json' },
      ...ONE_SHORT_TRY,
    });

  try {
    let body: unknown;
    try {
      body = await callOnce(await getApiToken());
    } catch (err: unknown) {
      if (statusOf(err) === 401) {
        body = await callOnce(await refreshApiToken());
      } else {
        throw err;
      }
    }
    return mapToDigestPosts(shapedLike<HydraHighlight>(membersOf(body)));
  } catch (err: unknown) {
    log.warn(
      { day: opts.day, list: opts.list, status: statusOf(err), err: messageOf(err) },
      'upstream highlights fetch failed for the Markdown variant',
    );
    return undefined;
  }
};
