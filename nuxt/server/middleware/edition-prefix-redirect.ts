// Keeps one canonical spelling of every French address, whichever way the
// edition flag is set: with it set, an address published before the editions
// had prefixes is moved under the French one for good; with it unset, the
// prefixed spelling is not a live surface yet and sends the reader back.
//
// Middleware rather than a server route: a Nitro route at these paths would
// take precedence over the Nuxt pages.

import { defineEventHandler, getQuery, sendRedirect } from 'h3';
import {
  DEFAULT_LOCALE,
  localeFromPrefix,
  pageForSegment,
  parseArchivePath,
  pathForPage,
  prefixForLocale,
  usEditionEnabled,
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

// The prefixed spelling, which exists as a route whether or not the flag
// publishes it: the pages live under it and answer unprefixed by alias.
const PREFIX = `/${prefixForLocale(DEFAULT_LOCALE, true)}`;

// The Coop-médias letter answers to no segment in the table: it exists in
// one edition only, so it is named here to move under the prefix all the
// same. The daily letter is carried by the table itself.
const NEWSLETTERS = ['lettre-quotidienne-coop-medias'];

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

// A second name a page answers to, and the page it names. An entry here is
// redirected to that page, in the spelling the flag makes canonical, and is
// never a route of its own.
const ALIASES: Record<string, EditionPage> = {
  'politique-de-confidentialite': 'legal',
};

const aliasRedirect = (
  withoutSlash: string,
  query: Record<string, unknown>,
  enabled: boolean,
): EditionRedirect | undefined => {
  const segment = withoutSlash.startsWith(`${PREFIX}/`)
    ? withoutSlash.slice(PREFIX.length + 1)
    : withoutSlash.slice(1);
  const page = ALIASES[segment];
  if (page === undefined) return undefined;

  return {
    to: `${pathForPage(page, DEFAULT_LOCALE, enabled)}${wholeQuery(query)}`,
    status: enabled ? 301 : 302,
  };
};

const movesUnderPrefix = (segment: string): boolean => {
  if (NEWSLETTERS.includes(segment)) return true;
  const page = pageForSegment(segment, DEFAULT_LOCALE);
  return page !== undefined && !GATED.includes(page);
};

export type EditionRedirect = { to: string; status: 301 | 302 };

// While the flag is unset the prefixed spelling is provisional, so it is sent
// back temporarily: a 301 here would be cached by browsers and would then
// fight the permanent redirect that goes the other way once the flag is set.
const backToPlainFrench = (withoutSlash: string, query: Record<string, unknown>): EditionRedirect | undefined => {
  if (withoutSlash === PREFIX) return { to: `/${wholeQuery(query)}`, status: 302 };
  if (!withoutSlash.startsWith(`${PREFIX}/`)) return undefined;

  const segments = withoutSlash.slice(PREFIX.length).split(/[\\/]+/).filter((part) => part !== '');

  return {
    to: `/${segments.map(encodeURIComponent).join('/')}${wholeQuery(query)}`,
    status: 302,
  };
};

// The address this request should have used, or undefined when it already did
// and when the address belongs to another gate or to no edition at all.
export const editionPrefixRedirectFor = (
  path: string,
  query: Record<string, unknown>,
  enabled: boolean = usEditionEnabled(),
): EditionRedirect | undefined => {
  const decoded = decodePath(path);
  const withoutSlash = decoded.length > 1 && decoded.endsWith('/') ? decoded.slice(0, -1) : decoded;

  const alias = aliasRedirect(withoutSlash, query, enabled);
  if (alias !== undefined) return alias;

  if (!enabled) return backToPlainFrench(withoutSlash, query);

  if (withoutSlash === '/' || withoutSlash === '') {
    return { to: `${PREFIX}${wholeQuery(query)}`, status: 301 };
  }

  const [, head = '', ...rest] = withoutSlash.split('/');

  // A name carrying a dot is a file, not a page; the rest belong to no
  // edition. Either way the address stays where it is.
  if (head === '' || head.includes('.') || UNMOVED.includes(head)) return undefined;

  if (localeFromPrefix(head) === undefined && parseArchivePath(withoutSlash) !== undefined) {
    return { to: `${PREFIX}${withoutSlash}${survivingQuery(query)}`, status: 301 };
  }

  // Only a single-segment address moves from here, and only one naming a page
  // that has no gate of its own.
  if (rest.length > 0 || !movesUnderPrefix(head)) return undefined;

  return { to: `${PREFIX}/${head}${survivingQuery(query)}`, status: 301 };
};

export default defineEventHandler((event) => {
  const target = editionPrefixRedirectFor(
    requestPathFor(event),
    getQuery(event) as Record<string, unknown>,
  );
  if (target === undefined) return;
  return sendRedirect(event, target.to, target.status);
});
