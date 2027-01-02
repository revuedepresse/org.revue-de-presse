// What the studio's routes share: the cookies that say who is there, and the
// way to the API, which holds everything else.

import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';
import {
  createError,
  deleteCookie,
  getCookie,
  getHeader,
  setCookie,
  setResponseHeader,
  type H3Event,
} from 'h3';
import { getApiToken, refreshApiToken } from './apiToken';
import { askedFromOurPages } from './same-origin';
import { logger } from './logger';
import { studioPath } from './studio-door';

const SESSION = 'studio_session';
const SIGN_IN_SECONDS = 600;
// A day's posts are read from Bluesky, and a video is announced to TikTok,
// while the person waits.
const PATIENCE_MS = 20_000;

const COOKIE = { httpOnly: true, secure: true, sameSite: 'lax', path: '/api/studio' } as const;

export type Answer = { status: number; body: unknown };

export const sessionOf = (event: H3Event): string | undefined => getCookie(event, SESSION);

export const openSession = (event: H3Event, token: string, seconds: number): void =>
  setCookie(event, SESSION, token, { ...COOKIE, maxAge: seconds });

export const closeSession = (event: H3Event): void => deleteCookie(event, SESSION, COOKIE);

/** Refuses a write another site had the browser make. */
export function guard(event: H3Event): void {
  setResponseHeader(event, 'cache-control', 'no-store');
  if (event.method !== 'GET' && !askedFromOurPages((name) => getHeader(event, name))) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden', data: { code: 'bad-request' } });
  }
}

const sealingKey = (): Buffer => {
  const secret = String(useRuntimeConfig().apiClientSecret ?? '');
  if (secret === '') throw createError({ statusCode: 503, data: { code: 'busy' } });

  return createHmac('sha256', secret).update('studio sign-in').digest();
};

const PROOF_SECONDS = 120;

/** Our word to the API that this person has just signed in to Bluesky. */
export function provenIdentity(did: string, handle: string) {
  const key = String(useRuntimeConfig().studioSiteKey ?? '');
  if (key === '') return undefined;
  const until = Math.floor(Date.now() / 1_000) + PROOF_SECONDS;
  const proof = createHmac('sha256', key).update(`studio session\n${did}\n${handle}\n${until}`).digest('hex');

  return { did, handle, until, proof };
}

/** Keeps what a sign-in will need on its way back, readable by us alone. */
export function rememberSignIn(event: H3Event, service: string, kept: Record<string, unknown>): void {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', sealingKey(), iv).setAAD(Buffer.from(service));
  const until = Date.now() + SIGN_IN_SECONDS * 1_000;
  const body = Buffer.concat([cipher.update(JSON.stringify({ until, kept }), 'utf8'), cipher.final()]);
  const sealed = Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url');
  setCookie(event, `studio_${service}`, sealed, { ...COOKIE, maxAge: SIGN_IN_SECONDS });
}

/** Gives it back, and has the browser forget it. */
export function recallSignIn(event: H3Event, service: string): Record<string, unknown> | undefined {
  const sealed = Buffer.from(getCookie(event, `studio_${service}`) ?? '', 'base64url');
  deleteCookie(event, `studio_${service}`, COOKIE);
  try {
    const open = createDecipheriv('aes-256-gcm', sealingKey(), sealed.subarray(0, 12))
      .setAAD(Buffer.from(service))
      .setAuthTag(sealed.subarray(12, 28));
    const { until, kept } = JSON.parse(Buffer.concat([open.update(sealed.subarray(28)), open.final()]).toString('utf8'));

    return until > Date.now() ? kept : undefined;
  } catch {
    return undefined;
  }
}

export async function askApi(
  method: string,
  path: string,
  options: { session?: string; body?: unknown; query?: Record<string, unknown> } = {},
): Promise<Answer> {
  const call = async (token: string): Promise<Answer> => {
    const answer = await $fetch.raw(new URL(`/api/studio/${path}`, String(useRuntimeConfig().apiBaseUrl)).toString(), {
      method: method as 'GET',
      query: options.query,
      body: options.body as Record<string, unknown> | undefined,
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/json',
        ...(options.session === undefined ? {} : { 'x-studio-session': options.session }),
      },
      timeout: PATIENCE_MS,
      retry: 0,
      ignoreResponseError: true,
    });

    return { status: answer.status, body: answer._data };
  };

  try {
    const answer = await call(await getApiToken());
    // A bearer that lapsed is ours to renew; a person who is signed out has a code.
    const ours = answer.status === 401 && codeIn(answer.body) === undefined;

    return ours ? await call(await refreshApiToken()) : answer;
  } catch (error) {
    logger.warn({ util: 'studio', path: path.replace(/[0-9a-f-]{36}/, ':id'), failure: error instanceof Error ? error.name : 'unknown' }, 'the API did not answer');

    return { status: 504, body: { code: 'no-answer' } };
  }
}

export function codeIn(body: unknown): string | undefined {
  const code = (body as { code?: unknown } | null | undefined)?.code;

  return typeof code === 'string' ? code : undefined;
}

export const studioAddress = (path: string): string =>
  new URL(path, String(useRuntimeConfig().public.siteOrigin)).toString();

/** Back to the page, which says what went wrong. */
export const backToStudio = (problem?: string): string => {
  const page = studioPath() ?? '/';

  return problem === undefined ? page : `${page}?problem=${encodeURIComponent(problem)}`;
};
