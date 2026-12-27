// Moves an address published before the editions had prefixes under the
// French one, which is where it now lives.
//
// Middleware rather than a server route: a Nitro route at these paths would
// take precedence over the Nuxt pages.

import { defineEventHandler, getQuery, sendRedirect } from 'h3';
import {
  DEFAULT_LOCALE,
  pageForSegment,
  prefixForLocale,
  type EditionPage,
} from '@revue-de-presse/addresses';
import { decodePath, requestPathFor } from '../utils/request-target';
import { survivingQuery } from '../utils/retired-query';

// The whole query, retired parameters included. The home page still reads
// `liste` to choose a list — no path segment replaces it there — so the root
// redirect carries it rather than dropping it.
const wholeQuery = (query: Record<string, unknown>): string => {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value === undefined) continue;
    for (const one of Array.isArray(value) ? value : [value]) params.append(name, String(one));
  }
  const spelled = params.toString();
  return spelled === '' ? '' : `?${spelled}`;
};

const PREFIX = `/${prefixForLocale(DEFAULT_LOCALE)}`;

// The newsletters answer to no segment in the table: their signup names the
// French lists, so they exist in one edition only.
const NEWSLETTERS = ['lettre-quotidienne', 'lettre-quotidienne-coop-medias'];

// Addresses that belong to no edition. The Bluesky three are registered with
// that service as they stand — the client metadata URL is the client id — and
// the rest are either machine-readable files or pages outside the editions.
const UNMOVED = [
  'bluesky-callback',
  'bluesky-client-metadata.json',
  'bluesky-jwks.json',
  'contenu-introuvable',
  'source',
  'studio',
  'api',
  '_nuxt',
  '_ipx',
];

// The live and sources addresses answer to the segments table too, and each
// has a gate of its own that moves it; sending them from here as well would
// cost a reader two hops.
const GATED: EditionPage[] = ['live', 'sources'];

const movesUnderPrefix = (segment: string): boolean => {
  if (NEWSLETTERS.includes(segment)) return true;
  const page = pageForSegment(segment, DEFAULT_LOCALE);
  return page !== undefined && !GATED.includes(page);
};

// The address this request should have used, or undefined when it already did
// and when the address belongs to another gate or to no edition at all.
export const editionPrefixRedirectFor = (
  path: string,
  query: Record<string, unknown>,
): string | undefined => {
  const decoded = decodePath(path);
  const withoutSlash = decoded.length > 1 && decoded.endsWith('/') ? decoded.slice(0, -1) : decoded;

  if (withoutSlash === '/' || withoutSlash === '') return `${PREFIX}${wholeQuery(query)}`;

  const [, head = '', ...rest] = withoutSlash.split('/');

  // A name carrying a dot is a file, not a page; the rest belong to no
  // edition. Either way the address stays where it is.
  if (head === '' || head.includes('.') || UNMOVED.includes(head)) return undefined;

  // Only a single-segment address moves from here, and only one naming a page
  // that has no gate of its own.
  if (rest.length > 0 || !movesUnderPrefix(head)) return undefined;

  return `${PREFIX}/${head}${survivingQuery(query)}`;
};

export default defineEventHandler((event) => {
  const target = editionPrefixRedirectFor(
    requestPathFor(event),
    getQuery(event) as Record<string, unknown>,
  );
  if (target === undefined) return;
  return sendRedirect(event, target, 301);
});
