import { styleSheet } from './_styles';
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

// A var() naming a token that does not exist is silent: the declaration is
// invalid at computed-value time and simply drops, so `padding:
// var(--separation-4)` is no padding rather than an error. The accessibility
// page shipped with exactly that — the scale stops at --separation-3 — and
// its card had no padding at all, markers hanging outside the box.
//
// Every custom property a component names must therefore be defined, either
// in the token file or by a component for its own use — unless the var()
// carries a fallback, as MetricsBar's line-height does, which is a deliberate
// default rather than a missing token.

const __dirname = dirname(fileURLToPath(import.meta.url));
const src = join(__dirname, '../../src');
const componentsDir = join(src, 'components');

const tokensCss = readFileSync(join(src, 'tokens/tokens.css'), 'utf8');
const componentsCss = styleSheet();
const components = readdirSync(componentsDir).filter((f) => f.endsWith('.vue'));

const defined = new Set<string>();
for (const match of tokensCss.matchAll(/^\s*(--[\w-]+)\s*:/gm)) defined.add(match[1]!);
// A component may define a property for its own use, as App does for the
// mobile dock's height.
for (const file of components) {
  const source = readFileSync(join(componentsDir, file), 'utf8');
  for (const match of source.matchAll(/(--[\w-]+)\s*:/g)) defined.add(match[1]!);
}
for (const match of componentsCss.matchAll(/(--[\w-]+)\s*:/g)) defined.add(match[1]!);

describe('every custom property the shared stylesheet uses is defined', () => {
  it('src/styles/components.css', () => {
    const used = [...componentsCss.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)].map((m) => m[1]!);
    const missing = [...new Set(used)].filter((name) => !defined.has(name));

    expect(missing, `undefined token(s) in components.css: ${missing.join(', ')}`).toEqual([]);
  });
});

describe('every custom property a component uses is defined', () => {
  it.each(components)('%s', (file) => {
    const source = readFileSync(join(componentsDir, file), 'utf8');
    // Only a var() with no fallback: `var(--x, 25px)` is a stated default.
    const used = [...source.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)].map((m) => m[1]!);
    const missing = [...new Set(used)].filter((name) => !defined.has(name));

    expect(missing, `undefined token(s) in ${file}: ${missing.join(', ')}`).toEqual([]);
  });
});
