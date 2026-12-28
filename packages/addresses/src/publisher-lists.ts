// Publisher lists the API ranks into a daily top 10, each addressed by its own
// path segment. Each list starts on the first day its members were collected for
// a whole day, so the calendar never offers a day the list cannot have.

import { PUBLISHER_LIST_UIDS } from './publisher-list-uids.generated';

export type PublisherListId =
  | 'presse-francaise'
  | 'medias-societaires-coop-medias'
  | 'presse-francaise-et-medias-societaires-coop-medias'
  | 'us';

// What a list was called before it was named after its address. Accepted
// wherever a value arrives from outside — a published link, a cron job's
// --list, a publisher's state file — and never produced.
export type LegacyPublisherListId = 'fr' | 'coop-medias' | 'fr-coop-medias';

const LEGACY_IDS: Record<LegacyPublisherListId, PublisherListId> = {
  'fr': 'presse-francaise',
  'coop-medias': 'medias-societaires-coop-medias',
  'fr-coop-medias': 'presse-francaise-et-medias-societaires-coop-medias',
};

// Address segments a reader may still hold, from a link, a bookmark or a
// search result. Each is redirected to the segment that replaces it.
const LEGACY_SLUGS: Record<string, PublisherListId> = {
  'coop-medias': 'medias-societaires-coop-medias',
};

const canonical = (id: string): PublisherListId | undefined =>
  LEGACY_IDS[id as LegacyPublisherListId];

export type PublisherList = {
  id: PublisherListId;
  label: string;
  // The segment this list takes in an address, empty for the default. This is
  // what a reader sees, and for every list that has one it is also the id.
  slug: string;
  // What the API calls this list. Its own vocabulary, which names the snapshot
  // files it has already written, so it does not move when this one does.
  apiId: string;
  // The edition this list belongs to. A reader of one edition is never offered
  // a list from another: the two are separate publications, not translations.
  locale: 'fr-FR' | 'en-US';
  firstDay: [year: number, month: number, day: number];
};

export const PUBLISHER_LISTS: [PublisherList, ...PublisherList[]] = [
  {
    id: 'presse-francaise',
    label: 'Médias français',
    slug: '',
    apiId: 'fr',
    locale: 'fr-FR',
    firstDay: [2025, 3, 4],
  },
  {
    id: 'medias-societaires-coop-medias',
    label: 'Coop-médias',
    slug: 'medias-societaires-coop-medias',
    apiId: 'coop-medias',
    locale: 'fr-FR',
    firstDay: [2025, 3, 4],
  },
  // Members of either list, each post counted once.
  {
    id: 'presse-francaise-et-medias-societaires-coop-medias',
    label: 'Médias français + Coop-médias',
    slug: 'presse-francaise-et-medias-societaires-coop-medias',
    apiId: 'fr-coop-medias',
    locale: 'fr-FR',
    firstDay: [2025, 3, 4],
  },
  // The US edition, read under /en-US/. Its members share none of the French
  // lists', so nothing it collects is counted twice. It was published in
  // December 2026 but not collected from then: the backfill carried it over
  // the same archive as the French lists.
  {
    id: 'us',
    label: 'US media',
    slug: '',
    apiId: 'us',
    locale: 'en-US',
    firstDay: [2025, 3, 4],
  },
];

// The ids alone, derived rather than restated, for the callers that only need
// to recognise one: the sitemap builder's ?liste= queries and the proxy's
// validation of ?list= (server/api/highlights.get.ts).
export const PUBLISHER_LIST_IDS: PublisherListId[] = PUBLISHER_LISTS.map((list) => list.id);

// Recognises a list id without coercing it, for the callers that must reject
// an unknown one rather than fall back to the French media (the API proxy
// answers 400). `publisherListFromQuery` below is the coercing counterpart.
export function isPublisherListId(value: unknown): value is PublisherListId {
  return typeof value === 'string' && (PUBLISHER_LIST_IDS as string[]).includes(value);
}

// How the API is asked for a list: neither the slug nor the id.
export function uidForList(id: PublisherListId | LegacyPublisherListId): string {
  const uid = PUBLISHER_LIST_UIDS[canonical(id) ?? (id as PublisherListId)];
  if (uid === undefined) throw new Error(`No publisher list is declared for "${id}".`);

  return uid;
}

// Recognises an id a caller may legitimately hold: one this site publishes, or
// one it used to. For a boundary that must reject an unknown list rather than
// fall back, while still serving a page or a service worker that predates a
// rename.
export function isKnownPublisherListId(
  value: unknown,
): value is PublisherListId | LegacyPublisherListId {
  return isPublisherListId(value) || (typeof value === 'string' && canonical(value) !== undefined);
}

// The canonical id for anything isKnownPublisherListId accepts.
export function publisherListFromKnownId(
  id: PublisherListId | LegacyPublisherListId,
): PublisherListId {
  return canonical(id) ?? (id as PublisherListId);
}

// The list a uid names, or undefined when no list has it. The inverse of
// uidForList, for a caller holding a wire value: the API's tryFromUid.
export function listFromUid(uid: string): PublisherListId | undefined {
  const found = PUBLISHER_LIST_IDS.find((id) => PUBLISHER_LIST_UIDS[id] === uid);

  return uid === '' ? undefined : found;
}

export function slugForList(id: PublisherListId): string {
  return PUBLISHER_LISTS.find((list) => list.id === id)?.slug ?? '';
}

// The list a path segment names, or undefined. Strict: the empty string is
// the default's absence from an address, not a way to spell it, and an id is
// not a slug.
// The list an address names by saying nothing: no path segment, no query
// parameter. Ask this rather than comparing against a list by name, so that
// moving the default is one edit here and not a sweep of every call site.
export const DEFAULT_PUBLISHER_LIST: PublisherListId = 'presse-francaise';

export function isDefaultList(id: PublisherListId | LegacyPublisherListId): boolean {
  return publisherListFromKnownId(id) === DEFAULT_PUBLISHER_LIST;
}

export function listFromSlug(slug: string): PublisherListId | undefined {
  if (slug === '') return undefined;

  return PUBLISHER_LISTS.find((list) => list.slug === slug)?.id ?? LEGACY_SLUGS[slug];
}

// True only of a segment this site still advertises. A gate redirects anything
// else that resolves; the sitemap and the canonicals name only these.
export function isCurrentSlug(slug: string): boolean {
  return PUBLISHER_LISTS.some((list) => list.slug !== '' && list.slug === slug);
}

// For the two addresses still named by query. Accepts a slug, as the paths
// spell it, or an id, which published links still carry; anything else falls
// back to the French media.
export function publisherListFromQuery(value: unknown): PublisherListId {
  if (isPublisherListId(value)) return value;
  if (typeof value === 'string') {
    const legacy = canonical(value);
    if (legacy !== undefined) return legacy;
    const bySlug = listFromSlug(value);
    if (bySlug !== undefined) return bySlug;
  }
  return PUBLISHER_LISTS[0].id;
}

export function firstDayOf(id: PublisherListId): Date {
  const list = PUBLISHER_LISTS.find((l) => l.id === id) ?? PUBLISHER_LISTS[0];
  const [y, m, d] = list.firstDay;
  return new Date(y, m - 1, d);
}

// The given day, or the list's first day when the list had not started yet.
export function withinList(date: Date, id: PublisherListId): Date {
  const first = firstDayOf(id);
  return date.getTime() < first.getTime() ? first : date;
}

