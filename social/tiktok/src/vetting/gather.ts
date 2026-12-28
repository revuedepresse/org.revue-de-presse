import { websiteFor } from '../websiteFor.ts';
import { handleToDisplayName } from '../displayNames.ts';
import { PUBLISHER_WEBSITES } from './publisherWebsites.ts';
import {
  DECLARATION_PATHS,
  oembedUrlFor,
  sameAsUsernames,
  usernamesIn,
  type Declaration,
  type Evidence,
  type Resolution,
} from './evidence.ts';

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

export async function resolveUsername(username: string, fetchImpl: Fetcher): Promise<Resolution> {
  try {
    const response = await fetchImpl(oembedUrlFor(username), {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) {
      await discard(response);
      return { username, exists: false };
    }

    const body = (await response.json()) as { author_name?: unknown };
    return {
      username,
      exists: true,
      ...(typeof body.author_name === 'string' ? { authorName: body.author_name } : {}),
    };
  } catch {
    return { username, exists: false };
  }
}

// The obvious guess, offered to the judge as a candidate and never as a fact:
// a resolving handle proves something is there, not who runs it.
export function guessedUsername(website: string): string {
  return website.replace(/\.[a-z.]+$/i, '').replace(/[^a-z0-9_.]/gi, '').toLowerCase();
}

// The name the publisher goes by, probed alongside the address so a plainer
// sibling of a language edition is seen rather than missed.
export function guessedFromHandle(publisherHandle: string): string {
  return publisherHandle.split('.')[0]?.replace(/[^a-z0-9_]/gi, '').toLowerCase() ?? '';
}

// A page confirms an address when it prints the publisher's name, which is
// what stops a wrong entry in the lookup from vetting another outlet's
// account.
export function pageNamesPublisher(html: string, publisherHandle: string): boolean {
  const name = handleToDisplayName(publisherHandle).toLowerCase();
  if (name.length < 4) return false;

  const flattened = html.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  return flattened.includes(name.replace(/[^a-z0-9]+/g, ' ').trim());
}

export async function gatherEvidence(
  publisherHandle: string,
  fetchImpl: Fetcher = fetch,
  alsoProbe: readonly string[] = [],
): Promise<Evidence> {
  const fromHandle = websiteFor(publisherHandle);
  const website = fromHandle ?? PUBLISHER_WEBSITES[publisherHandle] ?? null;
  const websiteSource = fromHandle === null && website !== null ? 'mapping' : 'handle';
  const evidence: Evidence = {
    publisherHandle,
    website,
    websiteSource,
    websiteNamesPublisher: websiteSource === 'handle',
    pagesNamedPublisher: false,
    declarations: [],
    resolutions: [],
    pagesRead: [],
    pagesFailed: [],
  };
  if (website === null) {
    for (const username of new Set(alsoProbe)) {
      evidence.resolutions.push(await resolveUsername(username, fetchImpl));
    }
    return evidence;
  }

  const declared = new Map<string, Declaration>();
  for (const path of DECLARATION_PATHS) {
    const url = `https://${website}${path}`;
    const html = await readPage(url, fetchImpl);
    if (html === null) {
      evidence.pagesFailed.push(url);
      continue;
    }
    evidence.pagesRead.push(url);
    if (pageNamesPublisher(html, publisherHandle)) {
      evidence.pagesNamedPublisher = true;
      if (websiteSource === 'mapping') {
        evidence.websiteNamesPublisher = true;
      }
    }

    const strong = new Set(sameAsUsernames(html));
    for (const username of usernamesIn(html)) {
      const seen = declared.get(username);
      if (seen === undefined) {
        declared.set(username, { username, declaredOn: url, inSameAs: strong.has(username) });
      } else if (strong.has(username) && !seen.inSameAs) {
        declared.set(username, { ...seen, declaredOn: url, inSameAs: true });
      }
    }
  }
  evidence.declarations = [...declared.values()];

  const candidates = new Set(
    [
      ...declared.keys(),
      guessedUsername(website),
      guessedFromHandle(publisherHandle),
      ...alsoProbe,
    ].filter(
      (username) => username !== '',
    ),
  );
  for (const username of candidates) {
    evidence.resolutions.push(await resolveUsername(username, fetchImpl));
  }

  return evidence;
}
