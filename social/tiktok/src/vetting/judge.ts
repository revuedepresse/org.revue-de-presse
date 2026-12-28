import { handleToDisplayName } from '../displayNames.ts';
import type { Evidence, Resolution } from './evidence.ts';

// TikTok gives an unclaimed account a numbered display name. A handle whose
// only name is one of those has nobody behind it.
const UNCLAIMED_NAME = /^user\d{6,}$/i;

export type Proposal = {
  publisherHandle: string;
  username: string | null;
  official: boolean;
  evidenceUrl: string | null;
  reason: string;
  // Set when the evidence admits more than one reading and an agent has to
  // settle it before the proposal may be stored.
  needsJudgement: boolean;
  alternatives: string[];
};

function normalise(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function namesTheSameOutlet(authorName: string, publisherHandle: string): boolean {
  const outlet = normalise(handleToDisplayName(publisherHandle));
  const author = normalise(authorName);
  return outlet !== '' && author !== '' && (author.includes(outlet) || outlet.includes(author));
}

export function isUnclaimed(resolution: Resolution | undefined): boolean {
  return resolution?.authorName !== undefined && UNCLAIMED_NAME.test(resolution.authorName);
}

export function proposeVerdict(evidence: Evidence): Proposal {
  const { publisherHandle, declarations, resolutions } = evidence;
  const resolutionOf = new Map(resolutions.map((r) => [r.username, r]));
  const base = { publisherHandle, alternatives: [] as string[] };

  if (evidence.website === null) {
    return { ...base, username: null, official: false, evidenceUrl: null, needsJudgement: false,
      reason: 'no website of its own to declare an account on' };
  }
  if (evidence.pagesRead.length === 0) {
    return { ...base, username: null, official: false, evidenceUrl: null, needsJudgement: false,
      reason: 'none of its pages could be read' };
  }

  const usable = declarations.filter((d) => resolutionOf.get(d.username)?.exists === true);
  if (usable.length === 0) {
    const guessed = resolutions.find((r) => r.exists);
    const note = guessed === undefined
      ? 'declares no account, and no handle of its name exists'
      : isUnclaimed(guessed)
        ? `declares no account; @${guessed.username} exists but is unclaimed`
        : `declares no account; @${guessed.username} exists but is unproven`;
    return { ...base, username: null, official: false, evidenceUrl: null, needsJudgement: false,
      reason: note };
  }

  const ranked = [...usable].sort((a, b) => {
    if (a.inSameAs !== b.inSameAs) return a.inSameAs ? -1 : 1;
    const named = (d: typeof a) =>
      namesTheSameOutlet(resolutionOf.get(d.username)?.authorName ?? '', publisherHandle);
    if (named(a) !== named(b)) return named(a) ? -1 : 1;
    return a.username.length - b.username.length;
  });

  const chosen = ranked[0] as (typeof ranked)[number];
  const runnerUp = ranked[1];
  const chosenName = resolutionOf.get(chosen.username)?.authorName;
  const corroborated = namesTheSameOutlet(chosenName ?? '', publisherHandle);
  const tied =
    runnerUp !== undefined &&
    runnerUp.inSameAs === chosen.inSameAs &&
    namesTheSameOutlet(resolutionOf.get(runnerUp.username)?.authorName ?? '', publisherHandle) ===
      corroborated;

  return {
    publisherHandle,
    username: chosen.username,
    official: true,
    evidenceUrl: chosen.declaredOn,
    needsJudgement: tied || isUnclaimed(resolutionOf.get(chosen.username)),
    alternatives: ranked.slice(1).map((d) => d.username),
    reason:
      `declared by the publisher${chosen.inSameAs ? ' as its own profile (sameAs)' : ''}` +
      (corroborated ? `, and the account answers to "${chosenName}"` : chosenName === undefined
        ? ''
        : `, though the account answers to "${chosenName}"`),
  };
}
