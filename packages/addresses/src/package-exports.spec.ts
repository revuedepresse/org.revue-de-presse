import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

// The exports map and index.ts drift apart silently: a module the index
// re-exports but the map omits resolves through the package root and fails
// through its own subpath, and nothing says so until someone imports it that
// way. `@revue-de-presse/addresses/editions` was missing for exactly that long.
describe('every module reachable through the index is reachable by its own subpath', () => {
  const root = join(import.meta.dirname, '..');
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
    exports: Record<string, string>;
  };

  const reExported = [...readFileSync(join(root, 'src/index.ts'), 'utf8')
    .matchAll(/from '\.\/([a-z-]+)'/g)].map((m) => m[1]);

  it('finds the index re-exporting something, so the assertion below means something', () => {
    expect(reExported.length).toBeGreaterThan(0);
  });

  it.each(reExported)('exports ./%s as a subpath', (module) => {
    expect(manifest.exports[`./${module}`]).toBe(`./src/${module}.ts`);
  });

  it('points every subpath at a file that exists', () => {
    const present = new Set(readdirSync(join(root, 'src')));
    for (const [subpath, target] of Object.entries(manifest.exports)) {
      expect(present, `${subpath} -> ${target}`).toContain(target.replace('./src/', ''));
    }
  });
});
