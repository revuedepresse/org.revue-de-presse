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
import { publicFetch } from './publicFetch.ts';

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

// Well past the largest front page of the roster; what lies beyond is not read.
export const MOST_BYTES_READ = 8 * 1024 * 1024;

async function readBody(response: Response): Promise<string> {
  if (response.body === null) return '';

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let read = 0;
  while (read < MOST_BYTES_READ) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    read += value.length;
    text += decoder.decode(value, { stream: true });
  }
  await reader.cancel();
  return text;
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
    return await readBody(response);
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

    return { username, ...descriptor.readResolution(JSON.parse(await readBody(response))) };
  } catch {
    return { username, exists: false };
  }
}

/** Resolves a candidate learnt after the crawl, unless it was already asked about. */
export async function offerCandidate(
  evidence: Evidence,
  username: string,
  descriptor: PlatformDescriptor,
  fetchImpl: Fetcher = publicFetch,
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
  fetchImpl: Fetcher = publicFetch,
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

    const html = await readBody(response);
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
  { declared: usernames, strong }: { declared: readonly string[]; strong: ReadonlySet<string> },
  url: string,
): void {
  for (const username of usernames) {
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
  fetchImpl: Fetcher = publicFetch,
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
    let named: boolean;
    let found: { declared: string[]; strong: Set<string>; siblings: string[] }[];
    try {
      named = reader.pageNamesPublisher(html, publisherHandle);
      found = descriptors.map((descriptor) => ({
        declared: reader.usernamesIn(html, descriptor),
        strong: new Set(reader.sameAsUsernames(html, descriptor)),
        siblings:
          descriptor.sharesHandlesWith === undefined
            ? []
            : reader.usernamesIn(html, descriptor.sharesHandlesWith),
      }));
    } catch {
      pagesFailed.push(url);
      continue;
    }

    pagesRead.push(url);
    if (named) {
      pagesNamedPublisher = true;
      if (websiteSource === 'mapping') {
        websiteNamesPublisher = true;
      }
    }

    platforms.forEach(({ declared, siblings }, at) => {
      const seen = found[at] as (typeof found)[number];
      noteDeclarations(declared, seen, url);
      for (const username of seen.siblings) {
        if (!siblings.has(username)) siblings.set(username, { username, declaredOn: url });
      }
    });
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
