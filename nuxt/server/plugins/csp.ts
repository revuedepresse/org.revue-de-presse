// Enforces script-src with the hashes of the page's own inline scripts.
//
// A hash depends on nothing but the document, so a page kept at the edge and
// its header stay true to each other however many visitors read them.
// netlify.toml and routeRules carry the directives that need no hash, and this
// plugin replaces Content-Security-Policy for the pages Nitro renders.

import { createHash } from 'node:crypto';
import { setResponseHeader } from 'h3';
import { defineNitroPlugin } from 'nitropack/runtime/plugin';
import { REPORT_ONLY_CSP } from '../../utils/security-headers';

const RUNS = /^(?:|module|importmap|speculationrules|text\/javascript|application\/javascript)$/i;

/** The CSP source of every inline script the document asks to run. */
export function inlineScriptHashes(markup: string): string[] {
  const hashes = [...markup.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, attributes = '']) => !/\ssrc\s*=/i.test(attributes))
    .filter(([, attributes = '']) => RUNS.test(/\stype\s*=\s*["']?([^"'\s>]*)/i.exec(attributes)?.[1] ?? ''))
    .map(([, , body = '']) => `'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`);

  return [...new Set(hashes)];
}

/**
 * The enforced policy for a rendered page.
 *
 * 'self' admits the site's own files and the metrics beacon the platform adds
 * at the edge; the hashes admit the inline scripts Nitro wrote. Nothing else
 * runs.
 *
 * style-src is deliberately absent, and stays in REPORT_ONLY_CSP. The icon
 * sprite holds fifteen <style> elements and is injected client-side with
 * innerHTML: enforcing style-src-elem refuses all fifteen and the icons lose
 * their fills.
 */
export function enforcedCspFor(markup: string): string {
  return [
    ["script-src 'self'", ...inlineScriptHashes(markup), "'report-sample'"].join(' '),
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

/** The observed policy, told of the same inline scripts. */
export function observedCspFor(markup: string): string {
  return REPORT_ONLY_CSP.replace("script-src 'self'", ["script-src 'self'", ...inlineScriptHashes(markup)].join(' '));
}

export default defineNitroPlugin((nitroApp) => {
  // render:response: by here the document is assembled, whatever the other
  // plugins added to it.
  nitroApp.hooks.hook('render:response', (response, { event }) => {
    if (typeof response.body !== 'string') return;
    if (!/^\s*<!DOCTYPE html>/i.test(response.body)) return;

    setResponseHeader(event, 'Content-Security-Policy', enforcedCspFor(response.body));
    setResponseHeader(event, 'Content-Security-Policy-Report-Only', observedCspFor(response.body));
  });
});
