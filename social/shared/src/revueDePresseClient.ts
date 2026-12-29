// The API client the publishers share: mint a token, ask for a day's top N,
// adapt the Hydra collection into plain records.

import {
  isDefaultList,
  uidForList,
  type LegacyPublisherListId,
  type PublisherListId,
} from '@revue-de-presse/addresses/publisher-lists';
import { DEFAULT_RANKING, type Ranking } from '@revue-de-presse/addresses/rankings';

export class UpstreamError extends Error {
  constructor(public readonly statusCode: number, message: string) {
    super(message);
    this.name = 'UpstreamError';
  }
}

// The fields every publisher reads. The API answers with more.
export type Highlight = {
  screenName: string;
  publicationId: string;
  url: string;
  text: string;
  date: string;
};

export type TopQuery = {
  // Named by uid on the wire. Omitted for the French media, ranked unasked.
  list?: PublisherListId | LegacyPublisherListId;
  limit?: number;
  // The counts the day is ranked on. Omitted asks for the configured default.
  ranking?: Ranking;
};

export const DEFAULT_LIMIT = 3;

// How many posts the site's own day page is built from: what
// nuxt/server/api/highlights.get.ts asks for.
export const PAGE_ITEMS_PER_PAGE = 10;

// An account the API has judged to belong to its publisher, with the page
// that said so.
export type VettedAccount = {
  publisherHandle: string;
  username: string;
  evidenceUrl: string;
  reason?: string;
  lastPostedOn?: string;
  confirmedOn?: string;
};

export type AccountVerdict = {
  publisherHandle: string;
  username: string | null;
  official: boolean;
  evidenceUrl: string | null;
  reason: string;
  lastPostedOn?: string;
  evidence?: unknown;
};

// The platforms the API vets accounts for. Omitted, a call means tiktok.
export type SocialPlatform = 'tiktok' | 'threads';

export type RevueDePresseClient = {
  fetchTop: (isoDate: string, query?: TopQuery) => Promise<Highlight[]>;
  fetchVettedAccounts: (platform?: SocialPlatform) => Promise<VettedAccount[]>;
  recordAccountVerdicts: (
    judgedBy: string,
    verdicts: readonly AccountVerdict[],
    platform?: SocialPlatform,
  ) => Promise<number>;
};

type CachedToken = { value: string; expiresAt: number };

type HydraHighlight = {
  '@id': string;
  publicationId: string;
  screenName: string;
  text: string;
  date: string;
  url: string;
};

type HydraCollection = {
  '@type': string;
  'hydra:member'?: HydraHighlight[];
  member?: HydraHighlight[];
};

export function createRevueDePresseClient(opts: {
  baseUrl: string;
  clientSecret: string;
}): RevueDePresseClient {
  let cached: CachedToken | null = null;

  async function mintToken(): Promise<string> {
    const url = new URL('/api/token', opts.baseUrl);
    const auth = 'Basic ' + Buffer.from(':' + opts.clientSecret).toString('base64');
    const res = await fetch(url.toString(), {
      method: 'POST',
      headers: { authorization: auth, accept: 'application/json' },
    });
    if (!res.ok) {
      throw new UpstreamError(res.status, `Token mint failed: ${res.status}`);
    }
    const body = (await res.json()) as {
      access_token: string;
      expires_in: number;
      token_type: string;
    };
    if (body.token_type !== 'Bearer' || !body.access_token) {
      throw new UpstreamError(500, 'Malformed token response');
    }
    cached = { value: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
    return body.access_token;
  }

  async function getToken(forceRefresh = false): Promise<string> {
    const now = Date.now();
    if (!forceRefresh && cached && cached.expiresAt - 60_000 > now) {
      return cached.value;
    }
    cached = null;
    return mintToken();
  }

  async function callHighlights(
    token: string,
    isoDate: string,
    query: TopQuery,
  ): Promise<Response> {
    const url = new URL('/api/highlights', opts.baseUrl);
    url.searchParams.set('distinctSources', '1');
    url.searchParams.set('includeRetweets', '0');
    url.searchParams.set('excludeMedia', '1');
    url.searchParams.set('startDate', isoDate);
    url.searchParams.set('endDate', isoDate);
    url.searchParams.set('itemsPerPage', String(query.limit ?? DEFAULT_LIMIT));
    if (query.list !== undefined && !isDefaultList(query.list)) {
      url.searchParams.set('list', uidForList(query.list));
    }
    url.searchParams.set('ranking', query.ranking ?? DEFAULT_RANKING);
    return fetch(url.toString(), {
      headers: { authorization: `Bearer ${token}`, accept: 'application/ld+json' },
    });
  }

  // Every call mints on 401 once, because a token outlives neither a
  // deployment nor a long vetting run.
  async function authorized(
    path: string,
    init: (token: string) => RequestInit,
  ): Promise<Response> {
    const url = new URL(path, opts.baseUrl).toString();
    let res = await fetch(url, init(await getToken()));
    if (res.status === 401) {
      res = await fetch(url, init(await getToken(true)));
    }
    return res;
  }

  // itemsPerPage is a request, not a promise: the answer can come back longer.
  function adapt(body: HydraCollection, limit: number): Highlight[] {
    const members = (body['hydra:member'] ?? body.member ?? []).slice(0, limit);
    return members.map((h) => ({
      screenName: h.screenName,
      publicationId: h.publicationId,
      url: h.url,
      text: h.text,
      date: h.date,
    }));
  }

  return {
    async fetchTop(isoDate: string, query: TopQuery = {}): Promise<Highlight[]> {
      let res = await callHighlights(await getToken(), isoDate, query);
      if (res.status === 401) {
        res = await callHighlights(await getToken(true), isoDate, query);
      }
      if (!res.ok) {
        throw new UpstreamError(res.status, `Highlights fetch failed: ${res.status}`);
      }
      return adapt((await res.json()) as HydraCollection, query.limit ?? DEFAULT_LIMIT);
    },

    async fetchVettedAccounts(platform?: SocialPlatform): Promise<VettedAccount[]> {
      // Absent, the parameter is not sent at all: the API then decides.
      const query = platform === undefined ? '' : `?${new URLSearchParams({ platform })}`;
      const res = await authorized(`/api/vetted-accounts${query}`, (token) => ({
        headers: { authorization: `Bearer ${token}`, accept: 'application/ld+json' },
      }));
      if (!res.ok) {
        throw new UpstreamError(res.status, `Vetted accounts fetch failed: ${res.status}`);
      }

      const body = (await res.json()) as { 'hydra:member'?: VettedAccount[]; member?: VettedAccount[] };
      return body['hydra:member'] ?? body.member ?? [];
    },

    async recordAccountVerdicts(
      judgedBy: string,
      verdicts: readonly AccountVerdict[],
      platform?: SocialPlatform,
    ): Promise<number> {
      if (verdicts.length === 0) {
        return 0;
      }

      const res = await authorized('/api/vetted-accounts', (token) => ({
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/ld+json',
          accept: 'application/ld+json',
        },
        body: JSON.stringify(
          platform === undefined ? { judgedBy, verdicts } : { judgedBy, verdicts, platform },
        ),
      }));
      if (!res.ok) {
        throw new UpstreamError(res.status, `Recording verdicts failed: ${res.status}`);
      }

      const body = (await res.json()) as { recorded?: number };
      return body.recorded ?? verdicts.length;
    },
  };
}
