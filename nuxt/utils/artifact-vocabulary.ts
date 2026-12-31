// The generated year-review artifacts name their lists as the API named them
// ("fr", "coop-medias"); the site names a list after its address. Everything
// past the read speaks the site's vocabulary, so the translation happens once,
// here, where an artifact enters.

import { PUBLISHER_LISTS } from '@revue-de-presse/addresses';

const BY_API_ID = new Map(PUBLISHER_LISTS.map((entry) => [entry.apiId, entry.id]));

export const listFromApiId = (apiId: string): string => BY_API_ID.get(apiId) ?? apiId;

// A name the roster does not hold is left as it is: an artifact naming a list
// the site has retired should read as that list and miss, not as another one.
export const inSiteVocabulary = <T>(artifact: T): T => {
  if (Array.isArray(artifact)) return artifact.map((item) => inSiteVocabulary(item)) as T;
  if (artifact === null || typeof artifact !== 'object') return artifact;

  const renamed: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(artifact as Record<string, unknown>)) {
    renamed[key] =
      key === 'list' && typeof value === 'string' ? listFromApiId(value) : inSiteVocabulary(value);
  }
  return renamed as T;
};

const KNOWN = new Set<string>(PUBLISHER_LISTS.map((entry) => entry.id));

/** The list a snapshot file is of, as the site spells it, or nothing. */
export const listOfSnapshot = (file: string): string | undefined =>
  partsOfSnapshot(file)?.list;

/** A snapshot file name: <YYYY-MM-DD>.<list>.<ranking>.json, in the API's words. */
export const partsOfSnapshot = (
  file: string,
): { day: string; list: string; ranking: string } | undefined => {
  const parts = file.split('.');
  if (parts.length !== 4 || parts[3] !== 'json') return undefined;
  const [day, named, ranking] = parts as [string, string, string, string];
  const list = listFromApiId(named);
  if (!KNOWN.has(list)) return undefined;
  return { day, list, ranking };
};
