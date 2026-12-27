import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  type EditionPage,
  type Locale,
  isPublished,
  pathForPage,
  publishedLists,
} from '@revue-de-presse/addresses';
import { htmlPathFor, livePath, sourcesPath } from '../utils/addresses';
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

// A page file as the route it defines: `[day]` eats one segment, `[...rest]`
// eats the remainder, and `index` names the directory itself.
const routePattern = (file: string): RegExp => {
  const segments = file.replace(/\.vue$/, '').split('/');
  if (segments[segments.length - 1] === 'index') segments.pop();

  const body = segments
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
describe('every address the catalogue emits is answered by a page', () => {
  const patterns = pageFiles(PAGES_DIR).map((file) => ({ file, pattern: routePattern(file) }));

  it.each(emittedAddresses())('$what -> $path', ({ path }) => {
    const answering = patterns.filter(({ pattern }) => pattern.test(path));

    expect(
      answering.map(({ file }) => file),
      `no page answers ${path}`,
    ).not.toHaveLength(0);
  });

  it('reads the pages directory it means to', () => {
    expect(patterns.length).toBeGreaterThan(20);
  });
});
