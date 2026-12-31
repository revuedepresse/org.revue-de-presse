// Asks who is there before anything the publishing studio answers: its page
// and the endpoints that publish in the account's name. Where no token is set
// (NUXT_STUDIO_TOKEN) there is no studio.

import { createHash, timingSafeEqual } from 'node:crypto';
import { createError, defineEventHandler, getHeader, setResponseHeader } from 'h3';
import { decodePath, requestTargetFor } from '../utils/request-target';

const STUDIO = /(?:^|\/)(?:studio|api\/tiktok)(?:\/|$)/;

/** Whether an address leads to the studio, however it is spelled. */
export const leadsToStudio = (target: string): boolean => {
  const [path = ''] = target.split('?');

  return [path, decodePath(path), decodePath(decodePath(path))].some((spelled) =>
    STUDIO.test(spelled.toLowerCase().replace(/[\\/]+/g, '/')),
  );
};

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/** What the studio does with a request, from the credential it carries. */
export const studioAnswerFor = (
  token: string,
  authorization: string | undefined,
): 'absent' | 'refused' | 'open' => {
  if (token === '') return 'absent';

  const said = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(authorization ?? '')?.[1];
  if (said === undefined) return 'refused';

  const credential = Buffer.from(said, 'base64').toString('utf8');
  const cut = credential.indexOf(':');
  const password = cut === -1 ? '' : credential.slice(cut + 1);

  return timingSafeEqual(digest(password), digest(token)) ? 'open' : 'refused';
};

export default defineEventHandler((event) => {
  if (!leadsToStudio(requestTargetFor(event)) && !leadsToStudio(event.path)) return;

  setResponseHeader(event, 'cache-control', 'no-store');
  const { studioToken } = useRuntimeConfig(event);
  const answer = studioAnswerFor(String(studioToken ?? ''), getHeader(event, 'authorization'));
  if (answer === 'open') return;
  if (answer === 'absent') throw createError({ statusCode: 404, statusMessage: 'Not Found' });

  setResponseHeader(event, 'www-authenticate', 'Basic realm="studio", charset="UTF-8"');
  throw createError({ statusCode: 401, statusMessage: 'Unauthorized' });
});
