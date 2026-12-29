import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../..');

// Where our own TypeScript lives. Anything generated, installed or built is
// not ours to hold to this.
const OURS = ['design-system/src', 'design-system/tests', 'nuxt', 'e2e'];
const NOT_OURS = /node_modules|[/][.](nuxt|output|dagger)[/]|[/](dist|coverage|test-results)[/]/;

// `any` switches the checker off: every field, every call, every misspelling
// on the value is accepted from there on. `unknown` is its opposite and is
// not what this refuses — it admits the value and refuses every use of it
// until something proves the shape, which is the only honest type for a
// payload that has just come off the network or an error a catch was handed.
const EXPLICIT_ANY = /(:\s*any\b|<any>|\bas any\b|\bany\[\])/;

// This file has to write the word to forbid it, so it answers for every
// file but itself.
const THE_CHECK = 'design-system/tests/unit/explicit-any.test.ts';

const walk = (at: string, found: string[] = []): string[] => {
  for (const entry of readdirSync(at)) {
    const path = join(at, entry);
    if (NOT_OURS.test(path)) continue;
    if (statSync(path).isDirectory()) walk(path, found);
    else if (path.endsWith('.ts') || path.endsWith('.vue')) found.push(path);
  }
  return found;
};

const written = (): string[] => {
  const sites: string[] = [];
  for (const root of OURS) {
    for (const file of walk(join(ROOT, root))) {
      if (file.endsWith(THE_CHECK)) continue;
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        const bare = line.trim();
        if (bare.startsWith('//') || bare.startsWith('*')) return;
        if (EXPLICIT_ANY.test(line)) sites.push(`${file.slice(ROOT.length + 1)}:${i + 1}`);
      });
    }
  }
  return sites;
};

describe('the checker is never switched off', () => {
  it('nowhere says any', () => {
    const sites = written();

    expect(sites, `${sites.length} site(s) say any:\n  ${sites.join('\n  ')}`).toEqual([]);
  });
});
