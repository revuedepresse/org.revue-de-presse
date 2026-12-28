// Every address the sitemap advertises has to be a page Nuxt will route to.
// The review's list addresses carry the list as a path segment, and a segment
// needs a route of its own: without one they are advertised and answer 404.

import { describe, expect, it } from 'vitest';
import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { buildLegacySitemapUrls } from '../sitemap/build-urls';

const pages = join(__dirname, '../pages');

// Nuxt's own mapping, narrowed to what the review's addresses use: a dynamic
// segment, a catch-all, and plain text.
const routeOf = (file: string): string =>
  `/${file}`
    .replace(/\.vue$/, '')
    .replace(/\/index$/, '')
    .replace(/\[\.\.\.(\w+)\]/g, ':rest*')
    .replace(/\[(\w+)\]/g, ':param');

const routes = (dir: string, prefix = ''): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? routes(join(dir, entry.name), `${prefix}${entry.name}/`)
      : entry.name.endsWith('.vue')
        ? [routeOf(`${prefix}${entry.name}`)]
        : [],
  );

// The French pages live under the prefix and answer unprefixed by alias, so
// an address is served when a route matches it either way.
const matches = (route: string, path: string): boolean =>
  matchesExactly(route, path) || matchesExactly(route, `/fr-FR${path}`);

const matchesExactly = (route: string, path: string): boolean => {
  const pattern = route
    .split('/')
    .map((part) =>
      part === ':rest*'
        ? '.+'
        : part
            .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            .replace(/:param/g, '[^/]+'),
    )
    .join('/');
  return new RegExp(`^${pattern}$`).test(path);
};

describe('the review advertises no address it cannot serve', () => {
  const served = routes(pages);

  const advertised = buildLegacySitemapUrls()
    .map((url) => (url.loc.startsWith('http') ? new URL(url.loc).pathname : url.loc))
    .filter((path) => path.includes('revue-de-l-annee'));

  it('advertises the review of each year for each list', () => {
    expect(advertised.length).toBeGreaterThanOrEqual(6);
  });

  it.each(
    buildLegacySitemapUrls()
      .map((url) => (url.loc.startsWith('http') ? new URL(url.loc).pathname : url.loc))
      .filter((path) => path.includes('revue-de-l-annee')),
  )('routes %s', (path) => {
    expect(
      served.some((route) => matches(route, path)),
      `no page routes ${path}; the pages are ${served.filter((r) => r.includes('annee')).join(', ')}`,
    ).toBe(true);
  });

  it('reads the pages directory it is checking', () => {
    expect(existsSync(pages)).toBe(true);
  });
});
