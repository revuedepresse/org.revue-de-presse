import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { URL_DISPLAY_MAX, displayUrl, isTruncatedUrl, urlHost } from '../../src/utils/display-url';

describe('displayUrl', () => {
  it('shows a short address whole, without scheme or www', () => {
    expect(displayUrl('https://www.vert.eco/articles/le-sujet')).toBe('vert.eco/articles/le-sujet');
    expect(displayUrl('http://reporterre.net/Le-carburant')).toBe('reporterre.net/Le-carburant');
  });

  it('drops a trailing slash rather than spending a character on it', () => {
    expect(displayUrl('https://www.coop-medias.org/')).toBe('coop-medias.org');
  });

  // The address of an article carries its whole title: this one is 151
  // characters, three times what a card column can hold.
  it('cuts a permalink at the card width and marks the cut', () => {
    const shown = displayUrl(
      'https://www.humanite.fr/medias/algerie/jean-michel-aphatie-mis-en-retrait-de-rtl-apres-avoir-dit-la-verite-historique-sur-la-colonisation-de-lalgerie',
    );

    expect(shown).toBe('humanite.fr/medias/algerie/jean-michel-aphatie-…');
    expect(shown.length).toBe(URL_DISPLAY_MAX);
    expect(shown.endsWith('…')).toBe(true);
  });

  it('leaves an address exactly at the limit alone', () => {
    const exact = `example.org/${'a'.repeat(URL_DISPLAY_MAX - 'example.org/'.length)}`;
    expect(exact.length).toBe(URL_DISPLAY_MAX);
    expect(displayUrl(`https://${exact}`)).toBe(exact);
    expect(displayUrl(`https://${exact}`).endsWith('…')).toBe(false);
  });

  it('is what the card renders', () => {
    const source = readFileSync(
      fileURLToPath(new URL('../../src/components/BlueskyPostCard.vue', import.meta.url)),
      'utf8',
    );
    expect(source).toContain('displayUrl(trimmed)');
    // The link still points at the address itself, not at the shown form.
    expect(source).toContain('href: trimmed');

    // Components carry no styles of their own: the card's rules ship in the
    // stylesheet the site loads, which is where the guard has to be.
    const css = readFileSync(
      fileURLToPath(new URL('../../src/styles/components.css', import.meta.url)),
      'utf8',
    );
    expect(css).toMatch(/rdp-bsky-post__body \{[^}]*overflow-wrap:\s*anywhere/);
  });
});

describe('isTruncatedUrl', () => {
  it('recognises an address Bluesky shortened for display', () => {
    expect(isTruncatedUrl('www.youtube.com/watch?v=X0HY...')).toBe(true);
    expect(isTruncatedUrl('https://disclose.ngo/fr/article/d…')).toBe(true);
  });

  it('leaves a whole address alone', () => {
    expect(isTruncatedUrl('https://reporterre.net/Le-glyphosate-reautorise')).toBe(false);
    expect(isTruncatedUrl('www.politis.fr/boutique/')).toBe(false);
  });

  it('is not fooled by a sentence that ends on an address', () => {
    expect(isTruncatedUrl('https://vert.eco/articles/le-sujet.')).toBe(false);
  });

  it('only counts an ellipsis that ends the address', () => {
    expect(isTruncatedUrl('https://example.org/a...b')).toBe(false);
  });
});

describe('the host an address shows', () => {
  it('is the one it leads to, not a name written before it', () => {
    expect(displayUrl('https://www.lemonde.fr@evil.example/article')).toBe('evil.example/article');
    expect(displayUrl('https://www.lemonde.fr\\@evil.example/')).toMatch(/^lemonde\.fr/);
    expect(urlHost('https://www.lemonde.fr:x@evil.example/article')).toBe('evil.example');
  });

  it('is shown whole however long it is', () => {
    const host = `www-lemonde-fr.${'a'.repeat(40)}.evil.example`;
    expect(displayUrl(`https://${host}/article/of/the/day`)).toBe(`${host}…`);
  });

  it('is read from an address written without its scheme', () => {
    expect(displayUrl('disclose.ngo/fr/article')).toBe('disclose.ngo/fr/article');
    expect(displayUrl('lemonde.fr@evil.example/article')).toBe('evil.example/article');
  });

  it('leaves the accents of a path as they were written', () => {
    expect(displayUrl('https://vert.eco/été?q=à#là')).toBe('vert.eco/été?q=à#là');
  });
});
