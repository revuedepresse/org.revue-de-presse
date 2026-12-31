import { TIKTOK_ENDPOINTS } from './tiktok';
import { refreshTokenIn, saveRefreshToken } from './tiktokTokenFile';
import { messageOf } from './upstream';

type CachedToken = { value: string; expiresAt: number };

let cached: CachedToken | null = null;
let inFlight: Promise<CachedToken> | null = null;

const REFRESH_LEAD_MS = 60_000;
const UNSTATED_LIFETIME_S = 600;

export class TikTokAuthUnavailable extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TikTokAuthUnavailable';
  }
}

export async function getTikTokAccessToken(): Promise<string> {
  const now = Date.now();
  if (cached && cached.expiresAt - REFRESH_LEAD_MS > now) {
    return cached.value;
  }
  if (inFlight) {
    return (await inFlight).value;
  }

  inFlight = mintToken().finally(() => {
    inFlight = null;
  });
  cached = await inFlight;
  return cached.value;
}

export function __resetTikTokTokenForTesting(): void {
  cached = null;
  inFlight = null;
}

type RefreshResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
};

async function mintToken(): Promise<CachedToken> {
  const config = useRuntimeConfig();
  const clientKey = config.tiktokClientKey as string;
  const clientSecret = config.tiktokClientSecret as string;
  const tokenFile = String(config.tiktokTokenFile ?? '');

  if (!tokenFile) {
    throw new TikTokAuthUnavailable(
      'NUXT_TIKTOK_TOKEN_FILE names no file; it has to be the one the daily publisher reads its token from',
    );
  }

  const refreshToken = await refreshTokenIn(tokenFile);
  if (!clientKey || !clientSecret || refreshToken === undefined) {
    throw new TikTokAuthUnavailable(
      'TikTok credentials are not configured; run `make tiktok-bootstrap` and set NUXT_TIKTOK_*',
    );
  }

  const body = new URLSearchParams({
    client_key: clientKey,
    client_secret: clientSecret,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });

  let response: RefreshResponse;
  try {
    response = await $fetch<RefreshResponse>(TIKTOK_ENDPOINTS.oauthToken, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
  } catch (error) {
    throw new TikTokAuthUnavailable(
      `TikTok refused the refresh token (${(messageOf(error) ?? 'unknown error')}); run \`make tiktok-bootstrap\` again`,
    );
  }

  if (response.error || !response.access_token) {
    throw new TikTokAuthUnavailable(
      `TikTok refused the refresh token (${response.error ?? 'no access_token'}); run \`make tiktok-bootstrap\` again`,
    );
  }

  const next = response.refresh_token;
  if (next !== undefined && next !== refreshToken) {
    try {
      await saveRefreshToken(tokenFile, next);
    } catch {
      throw new TikTokAuthUnavailable(
        'TikTok handed back a refresh token that could not be saved; run `make tiktok-bootstrap` again',
      );
    }
  }

  const lifetimeMs = (response.expires_in || UNSTATED_LIFETIME_S) * 1000;

  return { value: response.access_token, expiresAt: Date.now() + lifetimeMs };
}
