import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const read = (p: string): string => readFileSync(join(__dirname, p), 'utf8');

// The site map told every reader that three lists are offered and named the
// French ones, then printed the single list the US edition actually follows
// underneath. The sentence counts the lists it is about to print.
describe('the site map describes the lists it is about to show', () => {
  const component = read('../../src/components/SitemapPage.vue');

  it('reads the sole-list sentence when there is one list', () => {
    expect(component).toMatch(/\(lists\?\.length \?\? 0\) === 1/);
    expect(component).toMatch(/sitemap\.publications\.lists\.sole/);
  });

  it('carries that sentence in every edition', () => {
    for (const file of ['fr-FR.json', 'en-US.json', 'en-GB.json']) {
      const dict = JSON.parse(read(`../../src/locales/${file}`)) as Record<string, string>;
      expect(dict['sitemap.publications.lists.sole']).toBeTruthy();
    }
  });

  it('does not name the French lists in the sole-list sentence', () => {
    const enUS = JSON.parse(read('../../src/locales/en-US.json')) as Record<string, string>;
    expect(enUS['sitemap.publications.lists.sole']).not.toMatch(/Coop-médias|French media/);
  });
});
