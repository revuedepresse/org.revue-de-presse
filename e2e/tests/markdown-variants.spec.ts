import { test, expect } from '@playwright/test';

// The unit tests prove the pieces agree with each other. This proves they
// agree with what is actually served: that a dated page advertises its
// Markdown variant, that the advertised address answers as Markdown, and that
// it points back at the page it came from.
//
// /api/highlights is mocked at the upstream level via global-setup.ts.

// A day the fixtures cover, with the French suffix the site builds for it.
// Derived rather than hardcoded, because the suffix follows the runtime's
// resolved timezone — the same reason sitemap/build-urls.ts notes it.
// The canonical origin the site emits, whatever host the test server runs on.
const SITE_ORIGIN = 'https://revue-de-presse.org';

const DAY = '2026-05-01';
const suffixFor = (day: string): string =>
  new Date(`${day}T12:00:00`)
    .toLocaleDateString('fr-FR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s/g, '-');

const datedPath = `/${DAY}/actualites-du-${suffixFor(DAY)}`;

test.describe('Markdown variants', () => {
  test('a dated page advertises its Markdown variant and its own canonical', async ({ page }) => {
    await page.goto(datedPath);

    const alternate = page.locator('link[rel="alternate"][type="text/markdown"]');
    await expect(alternate).toHaveCount(1);
    const href = await alternate.getAttribute('href');
    expect(href).toContain(`${datedPath}.md`);

    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveCount(1);
    expect(await canonical.getAttribute('href')).toContain(datedPath);
  });

  test('the advertised address serves Markdown and canonicalises back to the page', async ({
    page,
    request,
    baseURL,
  }) => {
    await page.goto(datedPath);
    const href = await page
      .locator('link[rel="alternate"][type="text/markdown"]')
      .getAttribute('href');
    expect(href).toBeTruthy();

    // The head carries an absolute production URL; fetch the same path here.
    const path = new URL(href as string).pathname;
    const response = await request.get(path);

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('text/markdown; charset=utf-8');
    expect(response.headers()['link']).toContain('rel="canonical"');
    // The canonical the Markdown declares is the HTML page, not itself.
    expect(response.headers()['link']).toContain(datedPath);
    expect(response.headers()['link']).not.toContain('.md');

    const body = await response.text();
    expect(body.startsWith('---\n')).toBe(true);
    expect(body).toContain(`day: ${DAY}`);
    // Frontmatter `url` names the HTML page, as the specification asks.
    expect(body).toContain(`url: `);
    expect(body).toMatch(new RegExp(`url: https://[^\\n]*${datedPath}`));
    expect(body).toContain(`# Revue de presse`);
    void baseURL;
  });

  for (const reading of ['', '/first-measure']) {
    test(`the US edition serves the Markdown its page advertises${reading}`, async ({ page, request }) => {
      await page.goto(`/en-US/${DAY}/news-of-friday-may-1-2026${reading}`);
      const href = await page
        .locator('link[rel="alternate"][type="text/markdown"]')
        .getAttribute('href');
      expect(href).toBeTruthy();

      const response = await request.get(new URL(String(href)).pathname);
      expect(response.status()).toBe(200);
      expect(response.headers()['content-type']).toBe('text/markdown; charset=utf-8');
      expect(await response.text()).toContain('# Press review — Friday, May 1, 2026 — US media');
    });
  }

  test('each list and ranking is a Markdown address of its own', async ({ request }) => {
    const variants = [
      '',
      '?classement=premiere-mesure',
      '?liste=coop-medias',
      '?liste=coop-medias&classement=premiere-mesure',
      '?liste=fr-coop-medias',
      '?liste=fr-coop-medias&classement=premiere-mesure',
    ];

    const bodies = new Set<string>();
    for (const query of variants) {
      const response = await request.get(`${datedPath}.md${query}`);
      expect(response.status(), `${query || '(default)'} should serve`).toBe(200);
      const body = await response.text();
      // The mock tags its text with the list and ranking it was asked for, so
      // distinct bodies prove the query reached the upstream call.
      bodies.add(body);
      expect(response.headers()['link']).toContain('rel="canonical"');
    }
    expect(bodies.size).toBe(variants.length);
  });

  test('a Markdown address whose date suffix names another day is corrected', async ({ request }) => {
    const response = await request.get(`/${DAY}/actualites-du-lundi-1-janvier-2024.md`, {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(301);
    expect(response.headers()['location']).toBe(`${datedPath}.md`);
  });

  test('the HTML page still renders at its own address', async ({ request }) => {
    const response = await request.get(datedPath);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/html');
  });
});

test.describe('llms.txt', () => {
  test('is served as Markdown and curates rather than enumerates', async ({ request }) => {
    const response = await request.get('/llms.txt');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('text/markdown; charset=utf-8');

    const body = await response.text();
    expect(body.startsWith('# Revue de presse')).toBe(true);
    expect(body).toContain('> ');
    expect(body).toContain('Base URL: https://revue-de-presse.org');
    // One section per publisher list.
    expect(body).toContain('## Médias français');
    expect(body).toContain('## Coop-médias');
    // Curation, not a sitemap: a few dozen lines, not one per archived day.
    expect(body.split('\n').length).toBeLessThan(100);
  });

  test('is advertised with the describedby relation', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('link[rel="describedby"][type="text/markdown"]');
    await expect(link).toHaveCount(1);
    expect(await link.getAttribute('href')).toBe('/llms.txt');
  });

  test('names the reuse terms and the machine-readable reservation', async ({ request }) => {
    const body = await (await request.get('/llms.txt')).text();
    expect(body).toContain('/.well-known/tdmrep.json');
    expect(body).toContain('/conditions-utilisation');
  });
});

// A reservation under article 4 of directive (EU) 2019/790 only has effect if
// it is expressed by machine-readable means. The prose in
// /conditions-utilisation is not enough on its own, so this asserts the file a
// crawler actually reads is there and says what it should.
test.describe('TDM reservation', () => {
  test('serves a valid TDMRep document reserving the daily selection', async ({ request }) => {
    // Netlify rewrites /.well-known/tdmrep.json to this path; the preview
    // server has no rewrite, so the served file is checked at its real address.
    const response = await request.get('/well-known/tdmrep.json');
    expect(response.status()).toBe(200);

    const doc = JSON.parse(await response.text());
    expect(Array.isArray(doc)).toBe(true);
    expect(doc).toHaveLength(1);
    expect(doc[0].location).toBe('/');
    // 1 = reserved. The policy URL carries the nuance TDMRep's flag cannot:
    // commercial mining reserved, non-commercial use free.
    expect(doc[0]['tdm-reservation']).toBe(1);
    expect(doc[0]['tdm-policy']).toContain('/conditions-utilisation');
  });
});

const escapeForRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test.describe('the home page', () => {
  test('advertises the Markdown of the day it is showing, and canonicalises itself', async ({
    page,
  }) => {
    await page.goto('/');

    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveCount(1);
    expect(await canonical.getAttribute('href')).toBe(`${SITE_ORIGIN}/`);

    const alternate = page.locator('link[rel="alternate"][type="text/markdown"]');
    await expect(alternate).toHaveCount(1);
    const href = await alternate.getAttribute('href');
    // A dated, immutable address — never a Markdown rendering of `/` itself.
    expect(href).toMatch(/\/\d{4}-\d{2}-\d{2}\/actualites-du-[^/]+\.md$/);

    // And it resolves to Markdown that points back at its own dated page.
    // The advertised address is absolute, so it is reduced to a path here:
    // a bare href would send this request to the public site.
    const advertised = new URL(href!, SITE_ORIGIN);
    const response = await page.request.get(`${advertised.pathname}${advertised.search}`);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/markdown');
  });

  test('carries a non-default reading into both links', async ({ page }) => {
    await page.goto('/?liste=coop-medias');

    expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toMatch(
      new RegExp(
        `^${escapeForRegExp(SITE_ORIGIN)}/\\d{4}-\\d{2}-\\d{2}/actualites-du-[^/?]+/medias-societaires-coop-medias$`,
      ),
    );
    expect(
      await page.locator('link[rel="alternate"][type="text/markdown"]').getAttribute('href'),
    ).toMatch(/\/medias-societaires-coop-medias\.md$/);
  });
});
