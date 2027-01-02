import { createError, defineEventHandler, readBody } from 'h3';
import { accountFrom, startSignIn } from '../../../utils/blueskyIdentity';
import { guard, rememberSignIn } from '../../../utils/studio';

export default defineEventHandler(async (event) => {
  guard(event);
  const account = accountFrom((await readBody<{ handle?: unknown } | null>(event))?.handle);
  if (account === undefined) throw createError({ statusCode: 400, data: { code: 'bad-handle' } });

  const started = await startSignIn(account).catch(() => undefined);
  if (started === undefined) throw createError({ statusCode: 502, data: { code: 'bluesky-sign-in' } });
  rememberSignIn(event, 'bluesky', started.kept);

  return { url: started.url };
});
