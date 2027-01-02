import { defineEventHandler, getRequestURL, sendRedirect } from 'h3';
import { finishSignIn, type KeptState } from '../../../utils/blueskyIdentity';
import { askApi, backToStudio, codeIn, guard, openSession, provenIdentity, recallSignIn } from '../../../utils/studio';

export default defineEventHandler(async (event) => {
  guard(event);
  const back = (problem?: string) => sendRedirect(event, backToStudio(problem), 303);
  const params = getRequestURL(event).searchParams;
  const kept = recallSignIn(event, 'bluesky') as KeptState | undefined;
  if (kept === undefined || kept.key !== params.get('state')) return back('sign-in-expired');

  const identity = await finishSignIn(params, kept).catch(() => undefined);
  if (identity === undefined) return back('bluesky-sign-in');

  const proven = provenIdentity(identity.did, identity.handle);
  if (proven === undefined) return back('busy');

  const answer = await askApi('POST', 'sessions', { body: proven });
  const { token, seconds } = (answer.body ?? {}) as { token?: string; seconds?: number };
  if (answer.status !== 201 || !token || !seconds) return back(codeIn(answer.body) ?? 'no-answer');
  openSession(event, token, seconds);

  return back();
});
