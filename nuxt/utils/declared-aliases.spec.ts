import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { unprefixedAlias } from './edition-aliases';

// Nuxt applies a page's own `definePageMeta({ alias })` after the
// `pages:extend` hook has run, so the unprefixed spelling that hook adds is
// replaced by whatever the page declares. A page that declares any alias must
// therefore declare that spelling itself, or it answers only under the prefix
// — and, with the edition dark, the prefixed address redirects to an address
// no route serves.
const PAGES_DIR = fileURLToPath(new URL('../pages', import.meta.url));

const vueFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return vueFiles(full);
    return entry.name.endsWith('.vue') ? [relative(PAGES_DIR, full)] : [];
  });

const routePathOf = (file: string): string => {
  const segments = file.replace(/\.vue$/, '').split('/');
  if (segments[segments.length - 1] === 'index') segments.pop();
  return `/${segments.join('/')}`;
};

// The aliases a page declares, as written in its definePageMeta block.
const declaredAliases = (file: string): string[] => {
  const source = readFileSync(join(PAGES_DIR, file), 'utf8');
  const block = /alias:\s*\[([^\]]*)\]/.exec(source);
  const declared = block?.[1];
  if (declared === undefined) return [];
  return [...declared.matchAll(/['"`]([^'"`]+)['"`]/g)].flatMap((m) =>
    m[1] === undefined ? [] : [m[1]],
  );
};

const frenchPages = vueFiles(PAGES_DIR).filter((file) => file.startsWith('fr-FR/'));

describe('a French page that declares its own aliases', () => {
  it('finds the French pages to check', () => {
    expect(frenchPages.length).toBeGreaterThan(5);
  });

  it('declares the unprefixed spelling too, which pages:extend cannot add for it', () => {
    const missing = frenchPages
      .map((file) => ({ file, path: routePathOf(file), aliases: declaredAliases(file) }))
      .filter(({ aliases }) => aliases.length > 0)
      .filter(({ path, aliases }) => {
        const unprefixed = unprefixedAlias(path);
        return unprefixed !== undefined && !aliases.includes(unprefixed);
      })
      .map(({ file, path }) => `${file} serves ${path} but not ${unprefixedAlias(path)}`);

    expect(missing).toEqual([]);
  });
});
