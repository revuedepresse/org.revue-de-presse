import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  type EditionPage,
  type Locale,
  isPublished,
  pathForPage,
  publishedLists,
} from '@revue-de-presse/addresses';
import { htmlPathFor, livePath, sourcesPath } from '../utils/addresses';
import { addUnprefixedAliases } from '../utils/edition-aliases';
import { PUBLISHER_LIST_IDS } from '../utils/publisher-lists';
import { RANKING_CHOICES } from '../utils/rankings';

const PAGES_DIR = fileURLToPath(new URL('../pages', import.meta.url));

const LOCALES: Locale[] = ['fr-FR', 'en-US'];

const EDITION_PAGES: EditionPage[] = [
  'live',
  'sources',
  'legal',
  'terms',
  'contact',
  'support',
  'accessibility',
  'sitemap',
];

const pageFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return pageFiles(full);
    return entry.name.endsWith('.vue') ? [relative(PAGES_DIR, full)] : [];
  });

// A page file as the route it defines: `index` names the directory itself.
const routePath = (file: string): string => {
  const segments = file.replace(/\.vue$/, '').split('/');
  if (segments[segments.length - 1] === 'index') segments.pop();

  return `/${segments.join('/')}`;
};

// A route as what it matches: `[day]` eats one segment, `[...rest]` eats the
// remainder.
const patternFor = (route: string): RegExp => {
  const body = route
    .replace(/^\//, '')
    .split('/')
    .map((segment) =>
      segment
        .replace(/\[\.\.\.[^\]]+\]/g, '\u0000CATCHALL\u0000')
        .replace(/\[[^\]]+\]/g, '\u0000ONE\u0000')
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\u0000CATCHALL\u0000/g, '.+')
        .replace(/\u0000ONE\u0000/g, '[^/]+'),
    )
    .join('/');

  return new RegExp(`^/${body}$`);
};

const FLAG = 'NUXT_PUBLIC_US_EDITION_ENABLED';

// Every address the catalogue can emit, with the US edition counted in: its
// pages have to exist before it is switched on, not after.
const emittedAddresses = (): { what: string; path: string }[] => {
  const lists = publishedLists(true).map((list) => list.id);
  const addresses = [
    ...LOCALES.flatMap((locale) =>
      EDITION_PAGES.map((page) => ({
        what: `${page} (${locale})`,
        path: pathForPage(page, locale),
      })),
    ),
    ...lists.flatMap((list) => [
      { what: `live (${list})`, path: livePath(list) },
      { what: `sources (${list})`, path: sourcesPath(list) },
    ]),
    ...PUBLISHER_LIST_IDS.filter((list) => isPublished(list, true)).flatMap((list) =>
      RANKING_CHOICES.map((choice) => ({
        what: `day ${list}/${choice.id}`,
        path: htmlPathFor({ day: '2026-12-26', list, ranking: choice.id }),
      })),
    ),
  ];

  return addresses;
};

/**
 * The catalogue and the sitemap agree by construction — the sitemap builds
 * its entries from the same module — so comparing them asserts nothing. What
 * can genuinely diverge is the catalogue and the pages on disk: an address
 * the catalogue happily emits, that no page answers, is a 404 nobody notices
 * until a reader or a publisher reaches it.
 */
// The routes the site really defines: each page file, plus the unprefixed
// alias nuxt.config gives the French ones through this same function.
const routePatterns = (): { file: string; pattern: RegExp }[] => {
  const files = pageFiles(PAGES_DIR);
  const routes = addUnprefixedAliases(files.map((file) => ({ path: routePath(file), file })));

  return routes.flatMap((route) => {
    const spellings = [
      route.path,
      ...(route.alias === undefined ? [] : Array.isArray(route.alias) ? route.alias : [route.alias]),
    ];

    return spellings.map((spelling) => ({
      file: (route as unknown as { file: string }).file,
      pattern: patternFor(spelling),
    }));
  });
};

const patterns = routePatterns();

/**
 * Both ways the flag can be set, because both ship: a merge before the flag
 * is set must answer the addresses the site already serves, and setting it
 * must not reach for a page that was never written.
 */
describe.each([
  { state: 'unpublished', enabled: false },
  { state: 'published', enabled: true },
])('every address the catalogue emits is answered by a page ($state)', ({ enabled }) => {
  beforeEach(() => {
    if (enabled) process.env[FLAG] = 'true';
    else delete process.env[FLAG];
  });

  afterEach(() => {
    delete process.env[FLAG];
  });

  it('answers each of them', () => {
    const unanswered = emittedAddresses().filter(
      ({ path }) => !patterns.some(({ pattern }) => pattern.test(path)),
    );

    expect(unanswered.map(({ what, path }) => `${what} -> ${path}`)).toEqual([]);
  });

  it('reads the pages directory it means to', () => {
    expect(patterns.length).toBeGreaterThan(20);
  });
});
