import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const shell = readFileSync(join(__dirname, 'AppShell.vue'), 'utf8');

// readableDate falls back to French when it is asked for no language in
// particular, which is right for the edition that was there first and wrong
// for every page of the other one. The site map listed its most recent days
// as "samedi 26 décembre 2026" under an English heading.
describe('the site map names its days in the edition being read', () => {
  it('asks readableDate for this edition, not for its default', () => {
    expect(shell).toMatch(/readableDate\(ymd\(d\), editionLocale\.value\)/);
  });

  it('calls it once, and never without a language', () => {
    const calls = shell.match(/readableDate\(/g) ?? [];
    expect(calls).toHaveLength(1);
    expect(shell).toMatch(/readableDate\([^;]*editionLocale\.value\)/);
  });
});
