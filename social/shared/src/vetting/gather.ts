import { websiteFor } from '../websiteFor.ts';
import { PUBLISHER_WEBSITES } from './publisherWebsites.ts';
import type { PlatformDescriptor } from './platforms.ts';
import type { SocialPlatform } from '@revue-de-presse/social-shared/revueDePresseClient';
import {
  DECLARATION_PATHS,
  registrableDomain,
  type Declaration,
  type Evidence,
  type Resolution,
  type SiblingHandle,
} from './evidence.ts';
import type { HtmlReader } from './htmlReader.ts';
import { defaultHtmlReader } from './htmlReaders.ts';

export const USER_AGENT = 'Mozilla/5.0 (compatible; revue-de-presse-account-check/1.0)';

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** Releases the connection a response holds until its body is read. */
export async function discard(response: Response): Promise<void> {
  try {
    await response.body?.cancel();
  } catch {
    // A body already consumed or already errored holds nothing.
  }
}

async function readPage(url: string, fetchImpl: Fetcher): Promise<string | null> {
  try {
    const response = await fetchImpl(url, {
      headers: { 'user-agent': USER_AGENT, accept: 'text/html' },
      redirect: 'follow',
      signal: AbortSignal.timeout(25_000),
    });
    if (!response.ok) {
      await discard(response);
      return null;
    }
    return await response.text();
  } catch {
    return null;
  }
}

export async function resolveUsername(
  username: string,
  fetchImpl: Fetcher,
  descriptor: PlatformDescriptor,
): Promise<Resolution> {
  try {
    const response = await fetchImpl(descriptor.oembedUrlFor(username), {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      await discard(response);
      return { username, exists: false };
    }

    return { username, ...descriptor.readResolution(await response.json()) };
  } catch {
    return { username, exists: false };
  }
}

/** Resolves a candidate learnt after the crawl, unless it was already asked about. */
export async function offerCandidate(
  evidence: Evidence,
  username: string,
  descriptor: PlatformDescriptor,
  fetchImpl: Fetcher = fetch,
): Promise<void> {
  if (evidence.resolutions.some((resolution) => resolution.username === username)) return;
  evidence.resolutions.push(await resolveUsername(username, fetchImpl, descriptor));
}

/**
 * Reads a candidate's own profile and records whether it declares the
 * publisher's address. The guess alone proves nothing; this is what may
 * turn it into evidence.
 */
export async function probeProfileBacklink(
  evidence: Evidence,
  username: string,
  descriptor: PlatformDescriptor,
  fetchImpl: Fetcher = fetch,
  reader: HtmlReader = defaultHtmlReader,
): Promise<void> {
  const { profilePageUrlFor } = descriptor;
  if (profilePageUrlFor === undefined || evidence.website === null) return;
  if (evidence.backlinks.some((backlink) => backlink.username === username)) return;

  const profileUrl = profilePageUrlFor(username);
  try {
    const response = await fetchImpl(profileUrl, {
      headers: { accept: 'text/html', 'user-agent': USER_AGENT },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      await discard(response);
      evidence.backlinks.push({ username, declaresWebsite: false, profileUrl });
      return;
    }

    const html = await response.text();
    evidence.backlinks.push({
      username,
      declaresWebsite: reader.pageDeclaresWebsite(html, evidence.website),
      profileUrl,
    });
  } catch {
    evidence.backlinks.push({ username, declaresWebsite: false, profileUrl });
  }
}

// The obvious guess, offered to the judge as a candidate and never as a fact:
// a resolving handle proves something is there, not who runs it.
export function guessedUsername(website: string): string {
  return website.replace(/\.[a-z.]+$/i, '').replace(/[^a-z0-9_.]/gi, '').toLowerCase();
}

/**
 * The shapes a handle takes when the plain name is taken or ambiguous: the
 * address's suffix appended, with and without a separator. Each is a guess
 * like any other, and the profile still has to declare the publisher's
 * address before any of them is recorded.
 */
export function suffixedUsernames(website: string): string[] {
  const domain = registrableDomain(website);
  const [name, ...rest] = domain.split('.');
  const suffix = rest.join('').replace(/[^a-z0-9]/gi, '').toLowerCase();
  const bare = (name ?? '').replace(/[^a-z0-9]/gi, '').toLowerCase();
  if (bare === '' || suffix === '') return [];

  return [`${bare}${suffix}`, `${bare}_${suffix}`];
}

// The name the publisher goes by, probed alongside the address so a plainer
// sibling of a language edition is seen rather than missed.
export function guessedFromHandle(publisherHandle: string): string {
  return publisherHandle.split('.')[0]?.replace(/[^a-z0-9_]/gi, '').toLowerCase() ?? '';
}

function noteDeclarations(
  declared: Map<string, Declaration>,
  html: string,
  url: string,
  descriptor: PlatformDescriptor,
  reader: HtmlReader,
): void {
  const strong = new Set(reader.sameAsUsernames(html, descriptor));
  for (const username of reader.usernamesIn(html, descriptor)) {
    const seen = declared.get(username);
    if (seen === undefined) {
      declared.set(username, { username, declaredOn: url, inSameAs: strong.has(username) });
    } else if (strong.has(username) && !seen.inSameAs) {
      declared.set(username, { ...seen, declaredOn: url, inSameAs: true });
    }
  }
}

/** One crawl of the publisher's pages, answering for every platform asked about. */
export async function gatherEvidence(
  publisherHandle: string,
  descriptors: readonly PlatformDescriptor[],
  fetchImpl: Fetcher = fetch,
  alsoProbe: readonly string[] = [],
  reader: HtmlReader = defaultHtmlReader,
): Promise<Map<SocialPlatform, Evidence>> {
  const fromHandle = websiteFor(publisherHandle);
  const website = fromHandle ?? PUBLISHER_WEBSITES[publisherHandle] ?? null;
  const websiteSource = fromHandle === null && website !== null ? 'mapping' : 'handle';
  let websiteNamesPublisher = websiteSource === 'handle';
  let pagesNamedPublisher = false;
  const pagesRead: string[] = [];
  const pagesFailed: string[] = [];
  const platforms = descriptors.map((descriptor) => ({
    descriptor,
    declared: new Map<string, Declaration>(),
    siblings: new Map<string, SiblingHandle>(),
  }));

  for (const path of website === null ? [] : DECLARATION_PATHS) {
    const url = `https://${website}${path}`;
    const html = await readPage(url, fetchImpl);
    if (html === null) {
      pagesFailed.push(url);
      continue;
    }
    pagesRead.push(url);
    if (reader.pageNamesPublisher(html, publisherHandle)) {
      pagesNamedPublisher = true;
      if (websiteSource === 'mapping') {
        websiteNamesPublisher = true;
      }
    }

    for (const { descriptor, declared, siblings } of platforms) {
      noteDeclarations(declared, html, url, descriptor, reader);
      if (descriptor.sharesHandlesWith === undefined) continue;
      for (const username of reader.usernamesIn(html, descriptor.sharesHandlesWith)) {
        if (!siblings.has(username)) siblings.set(username, { username, declaredOn: url });
      }
    }
  }

  const gathered = new Map<SocialPlatform, Evidence>();
  for (const { descriptor, declared, siblings } of platforms) {
    const candidates = new Set(
      website === null
        ? alsoProbe
        : [
            ...declared.keys(),
            guessedUsername(website),
            guessedFromHandle(publisherHandle),
            ...alsoProbe,
          ].filter((username) => username !== ''),
    );
    const resolutions: Resolution[] = [];
    for (const username of candidates) {
      resolutions.push(await resolveUsername(username, fetchImpl, descriptor));
    }

    gathered.set(descriptor.platform, {
      publisherHandle,
      website,
      websiteSource,
      websiteNamesPublisher,
      pagesNamedPublisher,
      declarations: [...declared.values()],
      resolutions,
      pagesRead: [...pagesRead],
      pagesFailed: [...pagesFailed],
      backlinks: [],
      ...(descriptor.sharesHandlesWith === undefined ? {} : { siblingHandles: [...siblings.values()] }),
    });
  }

  return gathered;
}
