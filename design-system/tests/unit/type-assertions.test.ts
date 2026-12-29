import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '../../..');

const OURS = ['design-system/src', 'design-system/tests', 'nuxt', 'e2e'];
const NOT_OURS = /node_modules|[/][.](nuxt|output|dagger)[/]|[/](dist|coverage|test-results)[/]/;

// This file has to write the forms to count them, so it answers for every
// file but itself.
const THE_CHECK = 'design-system/tests/unit/type-assertions.test.ts';

/**
 * An assertion tells the checker to take our word for a type. Unlike `any`
 * it cannot be driven to nothing: at the edge of what can be proved at
 * runtime — a generic reading a payload, a library that states a wider type
 * than it returns — the assertion is the only expression there is.
 *
 * So this is a ratchet, not a ban. The budgets are what was left after the
 * ones that could be proved instead were proved: an error's message now
 * comes from a guard that admits a value that is not an Error, and an
 * element from an instanceof that admits one that is not that element. Each
 * number may fall and may never rise, which is the most an honest check can
 * ask here.
 *
 * Not counted, because neither takes the checker's word for anything:
 * `as const`, which narrows a literal to itself, and the `as` of an import.
 */
const BUDGET = { production: 60, specs: 123 };

const walk = (at: string, found: string[] = []): string[] => {
  for (const entry of readdirSync(at)) {
    const path = join(at, entry);
    if (NOT_OURS.test(path)) continue;
    if (statSync(path).isDirectory()) walk(path, found);
    else if (path.endsWith('.ts') || path.endsWith('.vue')) found.push(path);
  }
  return found;
};

const asserted = (): { production: string[]; specs: string[] } => {
  const found = { production: [] as string[], specs: [] as string[] };
  for (const root of OURS) {
    for (const file of walk(join(ROOT, root))) {
      if (file.endsWith(THE_CHECK)) continue;
      const spec = /\.(spec|test)\.[tj]s$/.test(file);
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        const bare = line.trim();
        // A comment is not an assertion, whichever way it opens. Only `//`
        // and a continuation `*` were skipped, so the first line of a `/** */`
        // block was read as code and any prose in it carrying the word `as`
        // counted against the budget.
        if (bare.startsWith('//') || bare.startsWith('*') || bare.startsWith('/*')) return;
        if (bare.includes('as const') || /^\s*(import|export)\b.*\bas\b/.test(bare)) return;
        if (!/\bas\s+[A-Za-z_{(]/.test(line)) return;
        found[spec ? 'specs' : 'production'].push(`${file.slice(ROOT.length + 1)}:${i + 1}`);
      });
    }
  }
  return found;
};

describe('taking the checker’s word for a type', () => {
  const found = asserted();

  it('never grows in the code that serves readers', () => {
    expect(
      found.production.length,
      `${found.production.length} assertion(s), budget ${BUDGET.production}. ` +
        'Prove the type instead — a guard, or instanceof — or lower the budget.',
    ).toBeLessThanOrEqual(BUDGET.production);
  });

  it('never grows in the specs', () => {
    expect(found.specs.length, `${found.specs.length} assertion(s), budget ${BUDGET.specs}.`)
      .toBeLessThanOrEqual(BUDGET.specs);
  });

  // A budget left above what is there would stop ratcheting without anyone
  // noticing, so the numbers are held to what the code actually does.
  it('states budgets that are no looser than the code needs', () => {
    expect(BUDGET.production).toBe(found.production.length);
    expect(BUDGET.specs).toBe(found.specs.length);
  });
});
