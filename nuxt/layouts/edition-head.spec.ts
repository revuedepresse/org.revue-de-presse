import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const layout = readFileSync(join(__dirname, 'default.vue'), 'utf8');
const config = readFileSync(join(__dirname, '../nuxt.config.ts'), 'utf8');

describe('the head of a page belongs to the edition serving it', () => {
  it('advertises the feeds from the layout, which knows the edition', () => {
    expect(layout).toMatch(/publishedFeedSourcesFor\(editionLocale\.value\)/);
  });

  // nuxt.config.ts is one set of links for every address the site answers, so
  // a feed named there is named in both editions at once.
  it('advertises no feed in the site-wide defaults', () => {
    const defaults = config.slice(config.indexOf('const headLinks'), config.indexOf('modules:'));
    expect(defaults).not.toMatch(/application\/rss\+xml/);
  });

  it('titles the Markdown variant in the edition\u2019s own language', () => {
    expect(layout).toMatch(/markdownAlternateTitle\(editionLocale\.value\)/);
    expect(layout).not.toMatch(/title: 'Revue de presse — source Markdown'/);
  });
});
