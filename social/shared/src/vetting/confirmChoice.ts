import type { Evidence } from './evidence.ts';
import type { Proposal } from './judge.ts';
import type { PlatformDescriptor } from './platforms.ts';
import type { MentionedAccount } from '../mentionedAccount.ts';

/**
 * The verdict for a publisher whose account a person picked: the choice stands,
 * unless the platform proves that account gone. Null when there is nothing to
 * confirm, so the caller keeps the proposal it had.
 */
export function confirmChosenAccount(
  proposal: Proposal,
  evidence: Evidence,
  accounts: Record<string, MentionedAccount>,
  descriptor: PlatformDescriptor,
): Proposal | null {
  if (!proposal.needsJudgement) return null;

  const chosen = accounts[proposal.publisherHandle];
  const username = chosen?.username;
  if (chosen === undefined || chosen.verified !== true || username === null || username === undefined) {
    return null;
  }

  const answers = evidence.resolutions.some(
    (resolution) => resolution.username === username && resolution.exists,
  );
  if (!answers && descriptor.resolutionProvesAbsence) return null;

  const evidenceUrl = chosen.evidence ?? evidence.website;
  if (evidenceUrl === null || evidenceUrl === undefined) return null;

  return {
    publisherHandle: proposal.publisherHandle,
    username,
    official: true,
    evidenceUrl,
    reason: `a person chose @${username} among ${[proposal.username, ...proposal.alternatives]
      .filter((candidate): candidate is string => candidate !== null)
      .map((candidate) => `@${candidate}`)
      .join(' and ')}${answers ? ', and the account still answers' : ''}`,
    needsJudgement: false,
    alternatives: [],
  };
}

/** The accounts a person has chosen, which a run confirms rather than re-decides. */
export function chosenUsernames(
  publisherHandle: string,
  accounts: Record<string, MentionedAccount>,
): string[] {
  const chosen = accounts[publisherHandle];
  const username = chosen?.username;
  if (chosen === undefined || chosen.verified !== true || username === null || username === undefined) {
    return [];
  }
  return [username];
}
