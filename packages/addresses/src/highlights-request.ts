import { isDefaultList, uidForList, type LegacyPublisherListId, type PublisherListId } from './publisher-lists';

export const HIGHLIGHTS_API_PATH = '/api/highlights';

/**
 * The address that asks the API for a ranking. Every caller builds it here.
 *
 * The API ranks the default list unasked, and knows the others by uid only.
 */
export const highlightsRequestUrl = (asked: {
  apiBaseUrl: string;
  from: string;
  to: string;
  list?: PublisherListId | LegacyPublisherListId | undefined;
  ranking?: string | undefined;
  limit?: number | undefined;
  withReposts?: boolean;
  withMedia?: boolean;
}): URL => {
  const url = new URL(HIGHLIGHTS_API_PATH, asked.apiBaseUrl);
  url.searchParams.set('distinctSources', '1');
  url.searchParams.set('includeRetweets', asked.withReposts ? '1' : '0');
  url.searchParams.set('excludeMedia', asked.withMedia ? '0' : '1');
  url.searchParams.set('startDate', asked.from);
  url.searchParams.set('endDate', asked.to);
  if (asked.limit !== undefined) url.searchParams.set('itemsPerPage', String(asked.limit));
  if (asked.list !== undefined && !isDefaultList(asked.list)) {
    url.searchParams.set('list', uidForList(asked.list));
  }
  if (asked.ranking !== undefined) url.searchParams.set('ranking', asked.ranking);

  return url;
};
