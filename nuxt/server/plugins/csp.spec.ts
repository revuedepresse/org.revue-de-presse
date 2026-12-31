import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { enforcedCspFor, inlineScriptHashes } from './csp';

const hashOf = (body: string) => `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`;

describe('inlineScriptHashes', () => {
  it('names each inline script by what it holds, accents and lines included', () => {
    const body = 'window.__NUXT__={a:"é"}\n;x()';

    expect(inlineScriptHashes(`<script>${body}</script>`)).toEqual([hashOf(body)]);
  });

  it('covers the importmap and an inline module', () => {
    const page = '<script type="importmap">{"imports":{}}</script><script type="module">a()</script>';

    expect(inlineScriptHashes(page)).toEqual([hashOf('{"imports":{}}'), hashOf('a()')]);
  });

  it('leaves out files and data, which need none', () => {
    const page = '<script type="module" src="/_nuxt/x.js" crossorigin></script>'
      + '<script type="application/json" id="__NUXT_DATA__">[1]</script>'
      + '<script type="application/ld+json">{}</script>';

    expect(inlineScriptHashes(page)).toEqual([]);
  });

  it('names a repeated script once', () => {
    expect(inlineScriptHashes('<script>a()</script><script>a()</script>')).toHaveLength(1);
  });
});

describe('enforcedCspFor', () => {
  const csp = enforcedCspFor('<script>a()</script>');

  it('admits the page\'s own scripts and the site\'s own files, and nothing else', () => {
    expect(csp).toMatch(new RegExp(`^script-src 'self' ${hashOf('a()').replace(/[+/]/g, '\\$&')} 'report-sample';`));
    expect(csp).not.toMatch(/https?:\/\/|unsafe-inline|nonce-/);
  });

  it('is the same for the same page, so both can be kept together', () => {
    expect(enforcedCspFor('<script>a()</script>')).toBe(csp);
  });

  it('does not enforce style-src, which the icon sprite would fail', () => {
    expect(csp).not.toContain('style-src');
  });

  it('keeps the directives that were already enforced', () => {
    for (const directive of ["worker-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'"]) {
      expect(csp).toContain(directive);
    }
  });
});
