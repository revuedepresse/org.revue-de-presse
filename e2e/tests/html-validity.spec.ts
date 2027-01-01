import { test, expect } from '@playwright/test';
import { HtmlValidate } from 'html-validate';

// Criterion 8.2 asks the source to be valid, and several ARIA mistakes are
// invalidity rather than style: an attribute on a role that does not take it,
// a name on an element that cannot carry one, a landmark with no name, a
// <style> where the content model forbids one. Checking the served HTML keeps
// those from coming back the way the axe gate keeps its own findings from
// coming back.
//
// Two rules are off and one is widened, with reasons rather than convenience:
//
//  - valid-id wants an id to begin with a letter, which is HTML 4. HTML 5 asks
//    only that an id be non-empty and free of ASCII whitespace, so Nuxt's
//    `__nuxt` and `__NUXT_DATA__` are valid and unfixable from here anyway.
//  - long-title caps a title at 70 characters. RGAA 8.6 asks that a title be
//    relevant, not that it be short; the home page's is long because it names
//    the day's leading publication, which is the relevant part.
//  - no-inline-style is a matter of taste rather than validity, and a picture's
//    sketch belongs to that picture alone: no stylesheet could carry it.
const validator = new HtmlValidate({
  extends: ['html-validate:recommended'],
  rules: {
    'valid-id': 'off',
    'long-title': 'off',
    'no-inline-style': ['error', { allowedProperties: ['display', 'background-image'] }],
  },
});

const ROUTES = [
  '/',
  '/sources',
  '/accessibilite',
  '/plan-du-site',
  '/mentions-legales',
  '/conditions-utilisation',
  '/nous-contacter',
  '/nous-soutenir',
  '/lettre-quotidienne',
  '/lettre-quotidienne-coop-medias',
  '/contenu-introuvable',
  '/revue-de-l-annee-2026',
  '/revue-de-l-annee-2025',
  '/en-direct',
  '/2026-05-01',
  '/2026-05-01/actualites-du-vendredi-1-mai-2026',
] as const;

for (const route of ROUTES) {
  test(`serves valid HTML: ${route}`, async ({ request }) => {
    const html = await (await request.get(route)).text();
    const report = await validator.validateString(html, `${route || '/'}.html`);

    const problems = report.results.flatMap((result) =>
      result.messages.map(
        (message) =>
          `  ${message.ruleId} (line ${message.line}): ${message.message}` +
          (message.selector ? `\n      ${message.selector}` : ''),
      ),
    );

    expect(problems, `${problems.length} validity problem(s) on ${route}:\n${problems.join('\n')}`).toEqual([]);
  });
}
