// Enforces script-src with a per-request nonce.
//
// A nonce has to be minted per response and stamped onto the very markup the
// header blesses, so it cannot come from a static header file: netlify.toml
// and routeRules carry the directives that need no nonce, and this plugin
// replaces Content-Security-Policy for the pages Nitro renders.

import { randomBytes } from 'node:crypto';
import { setResponseHeader } from 'h3';
import { defineNitroPlugin } from 'nitropack/runtime/plugin';
import { REPORT_ONLY_CSP } from '../../utils/security-headers';

/** Stamp the nonce onto every script and style element that lacks one. */
export function withNonce(markup: string, nonce: string): string {
  return markup.replace(
    /<(script|style)(?![^>]*\snonce=)(\s|>)/g,
    `<$1 nonce="${nonce}"$2`,
  );
}

/**
 * The enforced policy for a rendered page.
 *
 * Every script element Nitro emits is stamped by withNonce above, and
 * 'strict-dynamic' on script-src covers what those scripts go on to load.
 *
 * script-src-elem states the element rule separately and without
 * 'strict-dynamic', which in one directive makes 'self' inert. The platform
 * adds its metrics beacon to the HTML at the edge, after this plugin has run,
 * so no nonce can reach it: under one directive carrying both the nonce and
 * 'strict-dynamic' it was refused in every visitor's browser.
 *
 * style-src is deliberately absent, and stays in REPORT_ONLY_CSP. The icon
 * sprite holds fifteen <style> elements and is injected client-side with
 * innerHTML, so a nonce minted on the server cannot reach them: enforcing
 * style-src-elem refuses all fifteen and the icons lose their fills. Moving
 * those rules out of the sprite into the shared sheet is what would unblock
 * it, and that is a design-system change, not a header one.
 *
 * The rest of the strict policy stays report-only until more routes than the
 * two measured here have been observed under it.
 */
export function enforcedCspFor(nonce: string): string {
  return [
    `script-src-elem 'self' 'nonce-${nonce}' 'report-sample'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' 'report-sample'`,
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export default defineNitroPlugin((nitroApp) => {
  // render:response, not render:html: html hooks run in plugin registration
  // order, and noscript-banner.ts pushes a <style> into the head after this
  // one would have stamped the array, leaving exactly one element unsigned
  // for the policy to refuse. By here the document is assembled.
  nitroApp.hooks.hook('render:response', (response, { event }) => {
    if (typeof response.body !== 'string') return;
    if (!/^\s*<!DOCTYPE html>/i.test(response.body)) return;

    const nonce = randomBytes(16).toString('base64');
    response.body = withNonce(response.body, nonce);

    setResponseHeader(event, 'Content-Security-Policy', enforcedCspFor(nonce));
    setResponseHeader(event, 'Content-Security-Policy-Report-Only', REPORT_ONLY_CSP);
  });
});
