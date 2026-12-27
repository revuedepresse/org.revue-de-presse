import { describe, expect, it } from 'vitest';
import { enforcedCspFor, withNonce } from './csp';

describe('withNonce', () => {
  it('marks the inline scripts Nitro emits', () => {
    const out = withNonce('<script>window.__NUXT__={}</script>', 'abc');

    expect(out).toBe('<script nonce="abc">window.__NUXT__={}</script>');
  });

  it('marks the importmap and the entry script', () => {
    const out = withNonce(
      '<script type="importmap">{"imports":{}}</script>'
        + '<script type="module" src="/_nuxt/x.js"></script>',
      'abc',
    );

    // script-src still carries 'strict-dynamic', which makes 'self' inert
    // there, so the entry script needs the nonce to load what it imports.
    expect(out.match(/nonce="abc"/g)).toHaveLength(2);
  });

  it('marks style elements, including one inside a noscript', () => {
    const out = withNonce('<noscript><style>.a{color:red}</style></noscript>', 'abc');

    expect(out).toContain('<style nonce="abc">');
  });

  it('does not mark a tag twice', () => {
    const out = withNonce('<script nonce="old">x</script>', 'abc');

    expect(out).toBe('<script nonce="old">x</script>');
  });

  it('leaves other markup alone', () => {
    const html = '<div class="scriptish">text</div><p>styled</p>';

    expect(withNonce(html, 'abc')).toBe(html);
  });
});

describe('enforcedCspFor', () => {
  const csp = (nonce = 'abc') => enforcedCspFor(nonce);

  it('carries the nonce for scripts', () => {
    expect(csp()).toMatch(/script-src[^;]*'nonce-abc'/);
  });

  it('does not enforce style-src, which the icon sprite would fail', () => {
    // sprite.svg holds fifteen <style> elements and is injected client-side
    // with innerHTML, so no server-minted nonce can reach them. Enforcing
    // style-src-elem refuses all fifteen and the icons lose their fills.
    expect(csp()).not.toContain('style-src');
  });

  it('keeps the directives that were already enforced', () => {
    for (const directive of ["object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'"]) {
      expect(csp()).toContain(directive);
    }
  });

  it('includes strict-dynamic and report-sample', () => {
    expect(csp()).toContain("'strict-dynamic'");
    expect(csp()).toContain("'report-sample'");
  });

  it('states the element rule apart from strict-dynamic', () => {
    // A directive carrying both the nonce and 'strict-dynamic' ignores
    // 'self', and the platform injects its metrics beacon into the markup at
    // the edge, after the nonce has been stamped and can no longer reach it.
    const elem = /script-src-elem ([^;]*)/.exec(csp())?.[1] ?? '';

    expect(elem).toContain("'self'");
    expect(elem).toContain("'nonce-abc'");
    expect(elem).not.toContain("'strict-dynamic'");
  });

  it('keeps strict-dynamic for what a script loads, not for the element', () => {
    const scriptSrc = /(?:^|; )script-src ([^;]*)/.exec(csp())?.[1] ?? '';

    expect(scriptSrc).toContain("'strict-dynamic'");
  });

  it('refuses no element the nonce cannot reach, and admits nothing else', () => {
    // Everything same-origin or nonce-carrying, and no host beyond the origin.
    const elem = /script-src-elem ([^;]*)/.exec(csp())?.[1] ?? '';

    expect(elem).not.toMatch(/https?:\/\//);
    expect(elem).not.toContain("'unsafe-inline'");
  });
});

describe('enforcedCspFor and the service worker', () => {
  it("states worker-src, which 'strict-dynamic' stops script-src from covering", () => {
    expect(enforcedCspFor('abc')).toContain("worker-src 'self'");
  });
});
