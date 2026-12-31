import {
  AUTHORIZE_URL,
  EXCHANGE_URL,
  REFRESH_URL,
  TOKEN_URL,
} from './endpoints.ts';
import {
  GraphErrorSchema,
  LongLivedTokenSchema,
  ShortLivedTokenSchema,
  type LongLivedToken,
  type ShortLivedToken,
} from './types.ts';

/** Meta answers some failures with HTTP 200 and an error body. */
async function readOrThrow(res: Response, what: string): Promise<unknown> {
  const text = await res.text();

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error(`${what}: ${res.status} returned no JSON — ${text.slice(0, 200)}`);
  }

  const asError = GraphErrorSchema.safeParse(body);
  if (asError.success) {
    const e = asError.data.error;
    throw new Error(
      `${what}: ${e.message ?? 'unknown error'}` +
      (e.code === undefined ? '' : ` (code ${e.code}` +
        (e.error_subcode === undefined ? '' : `/${e.error_subcode}`) + ')'),
    );
  }

  if (!res.ok) {
    throw new Error(`${what}: ${res.status} ${text.slice(0, 200)}`);
  }

  return body;
}

export function authorizeUrl(params: {
  appId: string;
  redirectUri: string;
  scopes: readonly string[];
  state: string;
}): string {
  const url = new URL(AUTHORIZE_URL);
  url.searchParams.set('client_id', params.appId);
  url.searchParams.set('redirect_uri', params.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', params.scopes.join(','));
  url.searchParams.set('state', params.state);

  return url.toString();
}

/**
 * Reads the code out of whatever was pasted: the whole callback URL or the
 * query string alone. Threads appends `#_` to the
 * redirect, which never reaches the server but is visible in the address
 * bar, so it is stripped here rather than left to fail the exchange.
 */
export function extractCode(pasted: string): { code: string; state?: string } {
  const trimmed = pasted.trim().replace(/#_$/, '');

  const query = trimmed.includes('?') ? trimmed.slice(trimmed.indexOf('?') + 1) : trimmed;
  const params = new URLSearchParams(query);

  const error = params.get('error');
  if (error !== null) {
    const reason = params.get('error_reason');
    const described = params.get('error_description');

    throw new Error(
      `authorization was refused: ${error}` +
      (reason === null ? '' : ` (${reason})`) +
      (described === null ? '' : ` — ${described}`),
    );
  }

  const code = params.get('code');
  if (code !== null && code !== '') {
    return { code: code.replace(/#_$/, ''), state: params.get('state') ?? undefined };
  }

  throw new Error('no code found in what was pasted');
}

/** The code a callback carries, once it carries the state it was asked with. */
export function codeAnswering(pasted: string, expected: string | undefined): string {
  const { code, state } = extractCode(pasted);
  if (expected === undefined || state !== expected) {
    throw new Error('the callback does not carry the state this authorization was asked with');
  }

  return code;
}

export async function exchangeCode(params: {
  appId: string;
  appSecret: string;
  redirectUri: string;
  code: string;
}): Promise<ShortLivedToken> {
  const body = new URLSearchParams({
    client_id:     params.appId,
    client_secret: params.appSecret,
    grant_type:    'authorization_code',
    redirect_uri:  params.redirectUri,
    code:          params.code,
  });

  const res = await fetch(TOKEN_URL, {
    method:  'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });

  return ShortLivedTokenSchema.parse(await readOrThrow(res, 'exchanging the authorization code'));
}

/** Trades the one-hour token for a sixty-day one. */
export async function toLongLived(params: {
  appSecret: string;
  shortLivedToken: string;
}): Promise<LongLivedToken> {
  const url = new URL(EXCHANGE_URL);
  url.searchParams.set('grant_type', 'th_exchange_token');
  url.searchParams.set('client_secret', params.appSecret);
  url.searchParams.set('access_token', params.shortLivedToken);

  const res = await fetch(url, { method: 'GET' });

  return LongLivedTokenSchema.parse(await readOrThrow(res, 'exchanging for a long-lived token'));
}

/** Allowed once the token is 24 hours old, and the daily run always is. */
export async function refresh(longLivedToken: string): Promise<LongLivedToken> {
  const url = new URL(REFRESH_URL);
  url.searchParams.set('grant_type', 'th_refresh_token');
  url.searchParams.set('access_token', longLivedToken);

  const res = await fetch(url, { method: 'GET' });

  return LongLivedTokenSchema.parse(await readOrThrow(res, 'refreshing the token'));
}
