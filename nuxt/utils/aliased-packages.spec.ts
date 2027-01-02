import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { aliasesImportedBy } from './aliased-packages';

// A store as pnpm lays it: each package beside what it depends on.
const store = (): string => {
  const modules = mkdtempSync(join(tmpdir(), 'aliased-'));
  const put = (at: string, version: string, dependencies: Record<string, string> = {}): string => {
    const directory = join(modules, '.pnpm', at);
    mkdirSync(directory, { recursive: true });
    writeFileSync(join(directory, 'package.json'), JSON.stringify({ version, dependencies }));
    return directory;
  };
  const six = put('undici@6.1.0/node_modules/undici', '6.1.0');
  const fetcher = put('fetcher/node_modules/@labs/fetcher', '0.7.0', {
    undici_v6: 'npm:undici@^6.0.0',
    plain: '^1.0.0',
  });
  symlinkSync(six, join(modules, '.pnpm/fetcher/node_modules/undici_v6'));
  const client = put('client/node_modules/@proto/client', '1.0.0');
  mkdirSync(join(modules, '.pnpm/client/node_modules/@labs'));
  symlinkSync(fetcher, join(modules, '.pnpm/client/node_modules/@labs/fetcher'));
  mkdirSync(join(modules, '@proto'));
  symlinkSync(client, join(modules, '@proto/client'));
  return modules;
};

describe('the names a package is imported by', () => {
  it('follows the path to the importer and names the version installed', () => {
    expect(aliasesImportedBy(store(), ['@proto/client', '@labs/fetcher'])).toEqual({
      '.nitro/undici@6.1.0': 'undici_v6',
    });
  });

  it('says so when the path no longer leads there', () => {
    expect(() => aliasesImportedBy(store(), ['@proto/client', '@labs/gone'])).toThrow();
  });
});
