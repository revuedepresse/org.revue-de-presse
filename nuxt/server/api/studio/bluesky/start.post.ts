import { createError, defineEventHandler, readBody } from 'h3';
import { accountFrom, startSignIn } from '../../../utils/blueskyIdentity';
import { guard, rememberSignIn } from '../../../utils/studio';
import { opensStudio } from '../../../utils/studio-door';

export default defineEventHandler(async (event) => {
  guard(event);
  const said = await readBody<{ handle?: string; key?: string } | null>(event);
  if (!opensStudio(`/studio/${said?.key}`)) throw createError({ statusCode: 404, data: { code: 'not-found' } });
  const account = accountFrom(said?.handle);
  if (account === undefined) throw createError({ statusCode: 400, data: { code: 'bad-handle' } });

  const started = await startSignIn(account).catch(() => undefined);
  if (started === undefined) throw createError({ statusCode: 502, data: { code: 'bluesky-sign-in' } });
  rememberSignIn(event, 'bluesky', started.kept);

  return { url: started.url };
});
