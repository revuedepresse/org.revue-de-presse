import { PICTURE_ORIGINS } from '@revue-de-presse/addresses/bluesky-hosts';

/**
 * The response headers the site serves on every route.
 *
 * Nitro applies these to the pages it renders; netlify.toml repeats them for
 * the files Netlify's CDN serves without invoking the function. Both are
 * needed, and security-headers.spec.ts holds them to the same values.
 *
 * The Content-Security-Policy here is the one a response with no inline
 * content can carry. A rendered page gets a stricter one from
 * server/plugins/csp.ts, which hashes the page's own scripts and enforces
 * script-src with them; that cannot be expressed in a static header.
 */

/** The strict policy, still observed rather than enforced. */
export const REPORT_ONLY_CSP = [
  "default-src 'self'",
  "script-src 'self' 'report-sample'",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: ${PICTURE_ORIGINS.join(' ')}`,
  "media-src 'self' https://api.revue-de-presse.org",
  "font-src 'self'",
  "connect-src 'self' https://api.revue-de-presse.org",
  "manifest-src 'self'",
  "form-action 'self' https://api.revue-de-presse.org",
  "object-src 'none'",
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join('; ');

/** The directives that need no hash, and so can be served statically. */
export const STATIC_CSP = "object-src 'none'; base-uri 'none'; frame-ancestors 'none'";

export const SECURITY_HEADERS: Readonly<Record<string, string>> = Object.freeze({
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  // same-site, not same-origin: link unfurlers fetch the preview image
  // server-side and are unaffected, but a browser on another site is.
  'Cross-Origin-Resource-Policy': 'same-site',
  'Content-Security-Policy': STATIC_CSP,
  'Content-Security-Policy-Report-Only': REPORT_ONLY_CSP,
});
