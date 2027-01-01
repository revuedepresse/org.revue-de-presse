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
const BUDGET = { production: 104, specs: 158 };

/**
 * Whether one line takes the checker's word for a type.
 *
 * `as` is also an English word, and this reads source as text, so prose has
 * to be taken out before the line is read: a comment, and a string literal,
 * which is where a spec writes its own name.
 */
/**
 * One line with its prose blanked out: string literals and comments. The
 * text inside `${...}` is kept, because an assertion written there is code.
 */
const code = (line: string): string => {
  let out = '';
  let quote: string | null = null;
  let depth = 0;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (quote === null && (ch === "'" || ch === '"' || ch === '`')) {
      quote = ch;
      out += ' ';
      continue;
    }
    if (quote !== null) {
      if (ch === '\\') {
        i += 1;
        out += ' ';
        continue;
      }
      if (quote === '`' && ch === '$' && line[i + 1] === '{') {
        depth += 1;
        out += '  ';
        i += 1;
        continue;
      }
      if (depth > 0) {
        if (ch === '}') depth -= 1;
        out += ch;
        continue;
      }
      if (ch === quote) quote = null;
      out += ' ';
      continue;
    }
    if (ch === '/' && line[i + 1] === '/') break;
    out += ch;
  }
  return out;
};

/**
 * Whether one line takes the checker's word for a type.
 *
 * `as` is an English word too, and this check reads source as text. A spec
 * writes its own name in a string and a reason in a comment, and both were
 * read as code: of 475 lines counted, 136 were sentences.
 */
export const assertsAType = (line: string): boolean => {
  const bare = line.trim();
  if (bare.startsWith('//') || bare.startsWith('*') || bare.startsWith('/*')) return false;
  const read = code(line);
  if (read.includes('as const') || /^\s*(import|export)\b.*\bas\b/.test(read)) return false;
  return /\bas\s+[A-Za-z_{(]/.test(read);
};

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
        if (!assertsAType(line)) return;
        found[spec ? 'specs' : 'production'].push(`${file.slice(ROOT.length + 1)}:${i + 1}`);
      });
    }
  }
  return found;
};

// The word is English as well as TypeScript, and this check reads source as
// text, so prose has to be taken out first. Nothing below is an assertion;
// each of these shapes was counted as one.
describe('the checker reads code, not prose', () => {
  it('counts an assertion', () => {
    expect(assertsAType('const read = payload as Reading;')).toBe(true);
  });

  it('leaves a spec\u2019s own name alone', () => {
    expect(assertsAType("  it('takes the recent days as a prop', () => {")).toBe(false);
  });

  it('leaves a comment that follows code alone', () => {
    expect(assertsAType('const n = 1; // counted as a day')).toBe(false);
  });

  it('still sees an assertion beside prose', () => {
    expect(assertsAType('const read = payload as Reading; // served as a day')).toBe(true);
  });

  it('leaves a narrowing and an import alone', () => {
    expect(assertsAType("const list = 'us' as const;")).toBe(false);
    expect(assertsAType("import { a as b } from 'c';")).toBe(false);
  });
});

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
