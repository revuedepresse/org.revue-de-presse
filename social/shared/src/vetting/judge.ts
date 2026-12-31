import { handleToMatchingName } from '@revue-de-presse/social-shared/displayNames';
import type { Declaration, Evidence, Resolution } from './evidence.ts';
import type { PlatformDescriptor } from './platforms.ts';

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

// What a profile may add to an outlet's name, or leave out of it, and still
// be named after that outlet alone.
const AROUND_A_NAME = new Set([
  'the', 'le', 'la', 'les', 'l', 'com', 'fr', 'org', 'net', 'officiel', 'official',
]);

function bareName(name: string): string {
  const words = name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== '');
  return words.filter((word) => !AROUND_A_NAME.has(word)).join('');
}

export function namesTheSameOutlet(authorName: string, publisherHandle: string): boolean {
  const outlet = bareName(handleToMatchingName(publisherHandle));
  return outlet !== '' && bareName(authorName) === outlet;
}

// Whether anything besides a link ties a linked profile to the publisher, on
// a platform whose profiles state no name to compare.
function isAnswered({ username, inSameAs }: Declaration, evidence: Evidence): boolean {
  const { publisherHandle, website, backlinks, siblingHandles } = evidence;
  const ownNames = [handleToMatchingName(publisherHandle), publisherHandle, website ?? ''].map(normalise);

  return (
    inSameAs ||
    ownNames.includes(normalise(username)) ||
    backlinks.some((backlink) => backlink.username === username && backlink.declaresWebsite) ||
    (siblingHandles?.some((sibling) => sibling.username === username) ?? false)
  );
}

export function isUnclaimed(resolution: Resolution | undefined): boolean {
  return resolution?.authorName !== undefined && UNCLAIMED_NAME.test(resolution.authorName);
}

export function proposeVerdict(
  evidence: Evidence,
  descriptor: PlatformDescriptor,
): Proposal {
  const { publisherHandle, declarations, resolutions } = evidence;
  const resolutionOf = new Map(resolutions.map((r) => [r.username, r]));
  const base = { publisherHandle, alternatives: [] as string[] };

  if (evidence.website === null) {
    return { ...base, username: null, official: false, evidenceUrl: null, needsJudgement: false,
      reason: 'no website of its own to declare an account on' };
  }
  if (evidence.websiteNamesPublisher === false) {
    return { ...base, username: null, official: false, evidenceUrl: null, needsJudgement: false,
      reason: `the address held for it, ${evidence.website}, does not name it` };
  }
  if (evidence.pagesRead.length === 0) {
    return { ...base, username: null, official: false, evidenceUrl: null, needsJudgement: false,
      reason: 'none of its pages could be read' };
  }

  // A link on a page is not yet a claim: a publisher embeds other people's
  // videos and lists its staff. Where a profile carries a name, the link counts
  // only if the publisher says it is its own, or the name is the publisher's.
  const usable = declarations.filter((d) => {
    const resolution = resolutionOf.get(d.username);
    if (descriptor.resolutionProvesAbsence && resolution?.exists !== true) return false;
    if (!descriptor.corroboratesByName) return true;
    return d.inSameAs || namesTheSameOutlet(resolution?.authorName ?? '', publisherHandle);
  });
  if (usable.length === 0) {
    const linkedButUnnamed = declarations.find((d) => resolutionOf.get(d.username)?.exists === true);
    if (linkedButUnnamed !== undefined) {
      const name = resolutionOf.get(linkedButUnnamed.username)?.authorName;
      return { ...base, username: null, official: false, evidenceUrl: null, needsJudgement: false,
        reason: `links @${linkedButUnnamed.username}, which answers to "${name}" and is not claimed as its own` };
    }

    // The publisher declares nothing, but a profile may declare the
    // publisher. Anyone can write that on a profile of theirs, so it counts
    // once the publisher links the same handle where the platform shares its
    // usernames, and is left to a person otherwise.
    const claiming = evidence.backlinks.filter((backlink) => backlink.declaresWebsite);
    for (const { username } of claiming) {
      const sibling = evidence.siblingHandles?.find((handle) => handle.username === username);
      if (sibling === undefined) continue;

      return {
        ...base,
        username,
        official: true,
        evidenceUrl: sibling.declaredOn,
        needsJudgement: false,
        reason: 'the profile declares the publisher, which links the same handle on Instagram',
      };
    }

    const [unanswered, ...others] = claiming;
    if (unanswered !== undefined) {
      return {
        ...base,
        username: unanswered.username,
        official: false,
        evidenceUrl: unanswered.profileUrl,
        needsJudgement: true,
        alternatives: others.map((backlink) => backlink.username),
        reason: 'the profile declares the publisher, and nothing of the publisher answers it',
      };
    }

    const guessed = resolutions.find((r) => r.exists);
    const note = guessed === undefined
      ? descriptor.resolutionProvesAbsence
        ? 'declares no account, and no handle of its name exists'
        : 'declares no account'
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

  const exactElsewhere = resolutions.find(
    (r) =>
      r.exists &&
      r.username !== chosen.username &&
      normalise(r.authorName ?? '') === normalise(handleToMatchingName(publisherHandle)) &&
      normalise(chosenName ?? '') !== normalise(handleToMatchingName(publisherHandle)),
  );

  return {
    publisherHandle,
    username: chosen.username,
    official: true,
    evidenceUrl: chosen.declaredOn,
    needsJudgement:
      tied ||
      isUnclaimed(resolutionOf.get(chosen.username)) ||
      exactElsewhere !== undefined ||
      (!descriptor.corroboratesByName && !isAnswered(chosen, evidence)),
    alternatives: [
      ...ranked.slice(1).map((d) => d.username),
      ...(exactElsewhere === undefined ? [] : [exactElsewhere.username]),
    ],
    reason:
      `declared by the publisher${chosen.inSameAs ? ' as its own profile (sameAs)' : ''}` +
      (corroborated ? `, and the account answers to "${chosenName}"` : chosenName === undefined
        ? ''
        : `, though the account answers to "${chosenName}"`),
  };
}
