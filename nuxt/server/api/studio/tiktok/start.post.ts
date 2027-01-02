import { createHash, randomBytes } from 'node:crypto';
import { createError, defineEventHandler } from 'h3';
import { guard, rememberSignIn, sessionOf, studioAddress } from '../../../utils/studio';

export const CALLBACK = '/api/studio/tiktok/callback';
const AUTHORISE = 'https://www.tiktok.com/v2/auth/authorize/';
const SCOPES = 'user.info.basic,video.publish';

export default defineEventHandler(async (event) => {
  guard(event);
  const clientKey = String(useRuntimeConfig().tiktokClientKey ?? '');
  if (sessionOf(event) === undefined) throw createError({ statusCode: 401, data: { code: 'signed-out' } });
  if (clientKey === '') throw createError({ statusCode: 503, data: { code: 'tiktok-unavailable' } });

  const state = randomBytes(24).toString('base64url');
  const verifier = randomBytes(48).toString('base64url');
  rememberSignIn(event, 'tiktok', { state, verifier });

  const url = new URL(AUTHORISE);
  url.search = new URLSearchParams({
    client_key: clientKey,
    response_type: 'code',
    scope: SCOPES,
    redirect_uri: studioAddress(CALLBACK),
    state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  }).toString();

  return { url: url.toString() };
});
