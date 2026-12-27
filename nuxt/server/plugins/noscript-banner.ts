// Injects the JS-disabled fallback banner as a direct child of <body>.
//
// Going through `app.head.noscript` lands the content in <head>, where the
// inner <div> banner is invalid HTML and gets dropped by the parser. The
// `render:html` hook is the canonical place to append raw body markup —
// Nuxt's config-level `nitro.hooks` doesn't reliably register for this hook,
// so we register from a Nitro server plugin.

import { type Locale, t } from '@design-system/utils/i18n';
import { localeForPath } from '../../utils/rendering-locale';
import { defineNitroPlugin } from 'nitropack/runtime/plugin';

// The documents people are sent to read rather than to use: the legal notice
// and privacy policy, and the terms of service.
//
// They carry no fallback at all. They are exactly the pages a reviewer visits
// with JavaScript off — at TikTok, at an app store, at a registrar — where
// even a notice strip is noise on a document that needs no script to be read.
// TikTok rejected the privacy policy link on 2026-12-13 when the fallback
// still blanked the page.
// Every address that serves one, both editions and the unprefixed spellings
// a reviewer may already hold.
export const LEGAL_DOCUMENT_PATHS = [
  '/fr-FR/mentions-legales',
  '/fr-FR/politique-de-confidentialite',
  '/fr-FR/conditions-utilisation',
  '/en-US/legal-notice',
  '/en-US/terms-of-use',
  '/mentions-legales',
  '/politique-de-confidentialite',
  '/conditions-utilisation',
] as const;

// The rules live in a <noscript> in the <head>, where the spec allows <style>
// and <body> does not: an HTML validator reports `<style> element is not
// permitted as content under <body>`, and criterion 8.2 counts that against
// the page. Splitting costs nothing — <noscript> in the head is honoured the
// same way — and the <div> still cannot go there, which is what the hook
// comment above is about.
// The styling lives in a <noscript> in the <head>, where the spec allows
// <style> and <body> does not.
//
// It used to carry `body > *:not(noscript) { display: none }`, which blanked
// the page so that only the warning showed. That hid content the server had
// already rendered: the ranked publications, their links, the calendar's day
// links and every static page are in the HTML whether or not a script runs.
// Criterion 7.2 asks that the page shown without JavaScript give access to
// similar content, and a blank page gives access to none — so the rule is
// gone and the notice sits above the content instead of over it.
const NOSCRIPT_STYLE_HTML = `<noscript>
  <style>
    .rdp-noscript-banner {
      margin: 0; padding: 12px 24px;
      background: #006663; color: #fff;
      font: 16px/1.5 'Roboto', system-ui, -apple-system, sans-serif;
      text-align: center;
    }
    .rdp-noscript-banner-inner { max-width: 720px; margin: 0 auto; }
    .rdp-noscript-banner p { margin: 0; }
    .rdp-noscript-banner strong { font-weight: 600; }
  </style>
</noscript>`;

// role="alert" already implies an assertive live region, so aria-live on top
// of it is both redundant and contradictory; the role alone is correct.
//
// bodyPrepend rather than bodyAppend, so the notice precedes the content it
// qualifies in both reading order and tab order.
const bannerFor = (locale: Locale): string => `<noscript>
  <div class="rdp-noscript-banner" role="alert">
    <div class="rdp-noscript-banner-inner">
      <p>
        <strong>${t('noscript.disabled', undefined, locale)}</strong>
        ${t('noscript.body', undefined, locale)}
      </p>
    </div>
  </div>
</noscript>`;

// Whether this request gets the fallback at all. Both halves ask the same
// question: a page that took the blanking rule without the banner would go
// blank with nothing to explain why.
function wantsNoscriptFallback(path: string): boolean {
  // Compare the path alone: a query string belongs to the visit, not the
  // document, and a trailing slash names the same page. Matching on the raw
  // value would have let `…/mentions-legales?utm_source=tiktok` — which is
  // how a link shared for review tends to arrive — fall through to the
  // blanking banner.
  const route = (path.split('?')[0] ?? '').replace(/\/+$/, '') || '/';

  return !(LEGAL_DOCUMENT_PATHS as readonly string[]).includes(route);
}

// The two halves of the fallback for one request, or the empty string where
// the page must stay readable without it. Exported on their own so the choice
// can be tested without standing up a renderer.
export function noscriptStyleFor(path: string): string {
  return wantsNoscriptFallback(path) ? NOSCRIPT_STYLE_HTML : '';
}

export function noscriptBannerFor(path: string): string {
  return wantsNoscriptFallback(path) ? bannerFor(localeForPath(path.split('?')[0] ?? '/')) : '';
}

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:html', (html, { event }) => {
    const banner = noscriptBannerFor(event.path);

    if (banner === '') {

      return;

    }

    html.head.push(noscriptStyleFor(event.path));
    html.bodyPrepend.push(banner);
  });
});
