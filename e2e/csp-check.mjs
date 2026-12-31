// Reports every resource a deployed page's own Content-Security-Policy refuses.
//
// This has to run against a deployment, not a local server: the platform adds
// its metrics beacon to the HTML at the edge, so the one element the server
// does not write does not exist in `make preview` or in the dev server. Exits non-zero
// if anything is refused under enforcement; report-only violations are listed
// and do not fail, since that policy is observed rather than applied.
//
//   BASE_URL=https://revue-de-presse.org node csp-check.mjs [path ...]

import { chromium } from '@playwright/test';

const B = process.env.BASE_URL ?? 'https://revue-de-presse.org';
const paths = process.argv.slice(2);
const routes = paths.length ? paths : ['/', '/en-direct', '/conditions-utilisation'];

const browser = await chromium.launch();
let refused = 0;

for (const path of routes) {
  const page = await browser.newPage();
  await page.addInitScript(() => {
    globalThis.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      globalThis.__csp.push({
        uri: e.blockedURI || '(inline)',
        directive: e.effectiveDirective,
        enforced: e.disposition === 'enforce',
      });
    });
  });

  const response = await page.goto(`${B}${path}`, { waitUntil: 'networkidle', timeout: 60000 });
  // The listener is registered before any script runs, but a violation raised
  // during parsing is dispatched on the document, so give the event loop a
  // turn before reading them back.
  await page.waitForTimeout(1500);

  const violations = await page.evaluate(() => globalThis.__csp ?? []);
  const scripts = await page.locator('script').count();
  await page.close();

  const enforced = [...new Set(violations.filter((v) => v.enforced).map((v) => `${v.directive} ${v.uri}`))];
  const observed = [...new Set(violations.filter((v) => !v.enforced).map((v) => `${v.directive} ${v.uri}`))];

  console.log(`${path}  ${response?.status()}  ${scripts} script element(s)  ${enforced.length ? 'REFUSED' : 'nothing refused'}`);
  for (const v of enforced) console.log(`    refused   ${v}`);
  for (const v of observed) console.log(`    observed  ${v}`);
  refused += enforced.length;
}

await browser.close();
console.log(refused ? `\n${refused} refusal(s) under enforcement` : '\nno page is refused anything it asks for');
process.exit(refused ? 1 : 0);
