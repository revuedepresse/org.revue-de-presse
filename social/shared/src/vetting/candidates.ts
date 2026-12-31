import type { Evidence } from './evidence.ts';
import { guessedFromHandle, guessedUsername, suffixedUsernames } from './gather.ts';
import type { Proposal } from './judge.ts';

/**
 * The profiles whose own page may still settle a proposal: those it hesitates
 * between, or, when the publisher links none, the handles it would plausibly
 * sit under. A guess proves nothing until the profile names the publisher.
 */
export function profilesToRead(proposal: Proposal, evidence: Evidence): string[] {
  if (proposal.needsJudgement) {
    return [proposal.username, ...proposal.alternatives].filter((username) => username !== null);
  }
  if (proposal.official) return [];

  const { publisherHandle, website } = evidence;
  const guesses = [
    ...(website === null ? [] : [guessedUsername(website)]),
    guessedFromHandle(publisherHandle),
    ...(website === null ? [] : suffixedUsernames(website)),
  ];
  return [...new Set(guesses.filter((guess) => guess.length >= 3))];
}
