import { websiteFor } from '../websiteFor.ts';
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

async function readPage(url: string, fetchImpl: Fetcher): Promise<string | null> {
  try {
    const response = await fetchImpl(url, {
      headers: { 'user-agent': USER_AGENT, accept: 'text/html' },
      redirect: 'follow',
      signal: AbortSignal.timeout(25_000),
    });
    return response.ok ? await response.text() : null;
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
    if (!response.ok) return { username, exists: false };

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

export async function gatherEvidence(
  publisherHandle: string,
  fetchImpl: Fetcher = fetch,
): Promise<Evidence> {
  const website = websiteFor(publisherHandle);
  const evidence: Evidence = {
    publisherHandle,
    website,
    declarations: [],
    resolutions: [],
    pagesRead: [],
    pagesFailed: [],
  };
  if (website === null) return evidence;

  const declared = new Map<string, Declaration>();
  for (const path of DECLARATION_PATHS) {
    const url = `https://${website}${path}`;
    const html = await readPage(url, fetchImpl);
    if (html === null) {
      evidence.pagesFailed.push(url);
      continue;
    }
    evidence.pagesRead.push(url);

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

  const candidates = new Set([...declared.keys(), guessedUsername(website)]);
  for (const username of candidates) {
    evidence.resolutions.push(await resolveUsername(username, fetchImpl));
  }

  return evidence;
}
