import { defineEventHandler, getQuery, sendRedirect } from 'h3';
import { askApi, backToStudio, codeIn, guard, recallSignIn, sessionOf, studioAddress } from '../../../utils/studio';
import { CALLBACK } from './start.post';

export default defineEventHandler(async (event) => {
  guard(event);
  const back = (problem?: string) => sendRedirect(event, backToStudio(problem), 303);
  const { code, state } = getQuery(event);
  const kept = recallSignIn(event, 'tiktok');
  const session = sessionOf(event);
  if (session === undefined) return back('signed-out');
  if (kept === undefined || typeof state !== 'string' || kept.state !== state) return back('sign-in-expired');
  if (typeof code !== 'string') return back('tiktok-sign-in');

  const answer = await askApi('POST', 'tiktok/connection', {
    session,
    body: { code, verifier: kept.verifier, redirectUri: studioAddress(CALLBACK) },
  });

  return back(answer.status < 300 ? undefined : (codeIn(answer.body) ?? 'tiktok-sign-in'));
});
