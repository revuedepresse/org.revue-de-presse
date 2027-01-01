import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BLUESKY, PICTURES } from '@design-system/utils/bluesky';
import { BLUESKY_SITE, PICTURE_HOST, PICTURE_ORIGINS, RESIZABLE_PICTURES } from '@revue-de-presse/addresses/bluesky-hosts';
import { SECURITY_HEADERS } from './security-headers';

// netlify.toml in nuxt/ is the file Netlify reads, not the repository root's.
const netlifyToml = readFileSync(
  fileURLToPath(new URL('../netlify.toml', import.meta.url)),
  'utf8',
);

/** The `for = "/*"` block's header values, as Netlify would send them. */
const tomlHeaders = (): Record<string, string> => {
  const out: Record<string, string> = {};
  let inBlock = false;
  for (const line of netlifyToml.split('\n')) {
    if (line.trim() === 'for = "/*"') { inBlock = true; continue; }
    if (inBlock && line.startsWith('[[')) break;
    const m = inBlock ? line.match(/^\s{4}([A-Za-z-]+) = "((?:[^"\\]|\\.)*)"/) : null;
    if (m?.[1] && m[2] !== undefined) out[m[1]] = m[2];
  }
  return out;
};

describe('one source of truth', () => {
  it('netlify.toml serves exactly what Nitro serves', () => {
    // A page comes from the function and takes its headers from routeRules;
    // a file the CDN serves directly takes them from netlify.toml. They have
    // to agree, or a policy holds on assets and not on the page itself.
    expect(tomlHeaders()).toEqual({ ...SECURITY_HEADERS });
  });

  it('netlify.toml resizes exactly the pictures the site asks to resize', () => {
    const stated = /remote_images = \[([^\]]*)\]/.exec(netlifyToml)?.[1] ?? '';

    expect([...stated.matchAll(/"([^"]*)"/g)].map((one) => one[1]?.replaceAll('\\\\', '\\'))).toEqual(RESIZABLE_PICTURES);
  });

  it('the service worker keeps the pictures of the host the site reads', () => {
    const worker = readFileSync(fileURLToPath(new URL('../public/sw.js', import.meta.url)), 'utf8');

    expect(worker).toContain(`const AVATAR_PREFIX = '${PICTURE_HOST}/img/';`);
  });

  it('the design system names the hosts the rest of the site does', () => {
    expect(BLUESKY).toBe(BLUESKY_SITE);
    expect(PICTURES).toBe(PICTURE_HOST);
  });

  it('does not pin HSTS, which the platform already sends', () => {
    expect(tomlHeaders()).not.toHaveProperty('Strict-Transport-Security');
    expect(SECURITY_HEADERS).not.toHaveProperty('Strict-Transport-Security');
  });
});

describe('enforced headers', () => {
  it('refuse framing, sniffing and the features the site never uses', () => {
    expect(SECURITY_HEADERS['X-Frame-Options']).toBe('DENY');
    expect(SECURITY_HEADERS['X-Content-Type-Options']).toBe('nosniff');
    expect(SECURITY_HEADERS['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    for (const feature of ['camera', 'geolocation', 'microphone']) {
      expect(SECURITY_HEADERS['Permissions-Policy']).toContain(`${feature}=()`);
    }
    expect(SECURITY_HEADERS['Cross-Origin-Resource-Policy']).toBe('same-site');
  });

  it('enforce only the CSP directives that cannot break a page', () => {
    // No <object>, <embed> or <base> is rendered anywhere, and nothing frames
    // the site, so these three carry no risk and ship enforced.
    const csp = SECURITY_HEADERS['Content-Security-Policy'] ?? '';
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    // The hashes of a page's scripts cannot be written into a static header,
    // so the directives that need them are absent here and come from server/plugins/csp.ts instead.
    expect(csp).not.toContain('script-src');
    expect(csp).not.toContain('style-src');
    expect(csp).not.toContain('default-src');
  });
});

describe('report-only CSP', () => {
  const reportOnly = () => SECURITY_HEADERS['Content-Security-Policy-Report-Only'] ?? '';

  it('trials the strict policy without enforcing it', () => {
    expect(reportOnly()).toContain("default-src 'self'");
    expect(reportOnly()).toContain("'report-sample'");
  });

  it('allows the origins the browser really loads from', () => {
    // Avatars come from the Bluesky CDN and the client fetches the API; a
    // policy that omitted either would report false breakage on every visit.
    for (const origin of PICTURE_ORIGINS) {
      expect(reportOnly()).toMatch(new RegExp(`img-src[^;]*${RegExp.escape(origin)}(?=[ ;])`));
    }
    expect(reportOnly()).toMatch(/connect-src[^;]*https:\/\/api\.revue-de-presse\.org/);
    // Vite inlines assets under its 4 kB limit as base64 PNGs, which the
    // server-rendered HTML carries; without data: they are refused as images.
    expect(reportOnly()).toMatch(/img-src[^;]*\bdata:/);
  });

  it('keeps the newsletter form submittable', () => {
    // The subscribe form posts cross-origin to the API, so form-action cannot
    // be 'self' alone without breaking sign-up.
    expect(reportOnly()).toMatch(/form-action[^;]*https:\/\/api\.revue-de-presse\.org/);
  });
});
