import { describe, expect, it } from 'vitest';
import { LEGAL_DOCUMENT_PATHS, noscriptBannerFor, noscriptStyleFor } from './noscript-banner';

describe('noscriptBannerFor', () => {
  it('shows the notice on an ordinary page', () => {
    const banner = noscriptBannerFor('/2026-12-13/actualites-du-samedi-13-decembre-2026');

    expect(banner).toContain('JavaScript');
  });

  // Criterion 7.2 accepts a page that, without JavaScript, gives access to
  // similar content. The ranked publications are server-rendered: they are
  // already in the HTML, links and all. Blanking them hid content that was
  // there, so the notice sits above the page instead of covering it.
  it('never hides the page it warns about', () => {
    for (const path of ['/', '/2026-12-13', '/2026-12-13/actualites-du-samedi-13-decembre-2026',
                        '/sources', '/nous-soutenir', '/lettre-quotidienne']) {
      expect(noscriptStyleFor(path), path).not.toContain('display: none');
      expect(noscriptStyleFor(path), path).not.toContain('body > *:not(noscript)');
    }
  });

  it('keeps the notice out of the way rather than over the content', () => {
    expect(noscriptStyleFor('/')).not.toContain('position: fixed');
  });

  // <style> is not permitted under <body>, which an HTML validator reports and
  // criterion 8.2 counts against the page. The spec does allow <noscript> in
  // <head> holding <style>, so the rules go there and only the banner itself
  // stays in the body. Both halves answer to the same path, or a page would
  // get the blanking rule without the banner that explains it.
  it('puts the styling in the head, not beside the notice', () => {
    const path = '/2026-12-13/actualites-du-samedi-13-decembre-2026';

    expect(noscriptStyleFor(path)).toContain('<style>');
    expect(noscriptBannerFor(path)).not.toContain('<style>');
  });

  it.each(LEGAL_DOCUMENT_PATHS)('leaves %s free of the styling too', (path) => {
    expect(noscriptStyleFor(path)).toBe('');
  });

  // A reviewer — at TikTok, at a store, at a registrar — fetches these with
  // JavaScript off, and the blanking rule would leave them nothing but the
  // banner. The documents are server-rendered in full, so there is nothing
  // for the banner to stand in for.
  it.each(LEGAL_DOCUMENT_PATHS)('leaves %s readable without JavaScript', (path) => {
    expect(noscriptBannerFor(path)).toBe('');
  });

  it('reads the path alone, past a trailing slash or a query string', () => {
    expect(noscriptBannerFor('/mentions-legales/')).toBe('');
    expect(noscriptBannerFor('/mentions-legales?utm_source=tiktok')).toBe('');
    expect(noscriptBannerFor('/politique-de-confidentialite/')).toBe('');
  });

  it('does not mistake a page that merely begins the same way', () => {
    expect(noscriptBannerFor('/mentions-legales-archivees')).toContain('JavaScript');
  });
});

describe('the language the fallback speaks', () => {
  it('speaks French on a French address', () => {
    expect(noscriptBannerFor('/en-direct')).toContain('JavaScript est désactivé.');
  });

  it('speaks English on a US address', () => {
    const banner = noscriptBannerFor('/en-US/live');
    expect(banner).toContain('JavaScript is turned off.');
    expect(banner).not.toContain('désactivé');
  });
});
