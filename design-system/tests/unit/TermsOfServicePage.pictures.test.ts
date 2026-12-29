import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

import enGB from '../../src/locales/en-GB.json';
import enUS from '../../src/locales/en-US.json';
import frFR from '../../src/locales/fr-FR.json';

const __dirname = dirname(fileURLToPath(import.meta.url));
const source = readFileSync(
  join(__dirname, '../../src/components/TermsOfServicePage.vue'),
  'utf8',
);

const editions: [string, Record<string, string>][] = [
  ['fr-FR', frFR as Record<string, string>],
  ['en-US', enUS as Record<string, string>],
  ['en-GB', enGB as Record<string, string>],
];

// The site shows the pictures a publication carried, and the clause that
// acknowledged what belongs to someone else spoke only of press extracts
// and of their text. A reader of any edition is owed the same statement,
// so each is held to it rather than only the one that was read first.
describe('Article 5 — the pictures a publication carried', () => {
  it.each(editions)('%s says whose the pictures remain', (_name, dict) => {
    const said = dict['terms.ip.pictures'];

    expect(said, 'the clause itself').toBeTruthy();
    expect((said ?? '').length, 'a clause that says something').toBeGreaterThan(120);
  });

  it.each(editions)('%s names who makes a picture, not only who prints it', (_name, dict) => {
    const said = (dict['terms.ip.pictures'] ?? '').toLowerCase();
    const named = ['photograph', 'illustrat', 'agence', 'agenc', 'rédaction', 'redaction', 'editorial'];

    expect(
      named.filter((who) => said.includes(who)).length,
      `names among ${named.join(', ')}`,
    ).toBeGreaterThanOrEqual(3);
  });

  // Reproducing a whole picture is not the short quotation the clause about
  // text rests on, so the clause must grant nothing over one — whether it
  // names that exception to set it aside or leaves it out entirely.
  it.each(editions)('%s grants nothing over a picture', (_name, dict) => {
    const said = (dict['terms.ip.pictures'] ?? '').toLowerCase();

    expect(said).toMatch(/aucune autorisation|no permission|cannot grant|grant no/);
  });

  it.each(editions)('%s withholds any permission over a picture', (_name, dict) => {
    const said = (dict['terms.ip.publishers-rights'] ?? '').toLowerCase();

    expect(said).toMatch(/image|picture|illustration|photograph/);
  });

  it('the page shows the clause, or no reader is served it', () => {
    expect(source).toContain('terms.ip.pictures');
  });
});
