import { createError, defineEventHandler, getQuery, getRouterParam, readBody, setResponseStatus } from 'h3';
import { askApi, closeSession, codeIn, guard, sessionOf } from '../../utils/studio';
import { mayBeAsked } from '../../utils/studio-paths';

export default defineEventHandler(async (event) => {
  guard(event);
  const path = getRouterParam(event, 'path') ?? '';
  if (!mayBeAsked(event.method, path)) throw createError({ statusCode: 404, data: { code: 'not-found' } });

  const session = sessionOf(event);
  if (session === undefined) throw createError({ statusCode: 401, data: { code: 'signed-out' } });

  const writes = event.method === 'POST' || event.method === 'PATCH';
  const answer = await askApi(event.method, path, {
    session,
    query: getQuery(event),
    body: writes ? ((await readBody(event)) ?? {}) : undefined,
  });
  if (answer.status === 401) closeSession(event);
  setResponseStatus(event, answer.status);
  if (answer.status >= 400) return { data: { code: codeIn(answer.body) ?? (answer.status === 429 ? 'busy' : 'no-answer') } };

  return answer.body ?? null;
});
