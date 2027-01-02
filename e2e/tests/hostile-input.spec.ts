import { test, expect } from '@playwright/test';
import { HOSTILE_DAY } from '../fixtures/highlights';

const REVIEW = '/revue-de-l-annee-2026';

test.describe('what the publishers send', () => {
  test('a post whose addresses are scripts links nowhere but to its publisher', async ({ page }) => {
    await page.goto(`/${HOSTILE_DAY}`);
    await expect(page.getByText('Hostile post 1.').first()).toBeVisible();

    const addresses = await page
      .locator('a[href]')
      .evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    expect(addresses.filter((address) => /^\s*javascript:/i.test(address))).toEqual([]);
    expect(addresses).toContain('https://www.lemonde.fr/article');
  });

  test('an address shows the host it really leads to', async ({ page }) => {
    await page.goto(`/${HOSTILE_DAY}`);
    const link = page.locator('a[href*="evil.example"]').first();
    await expect(link).toHaveText(/^evil\.example/);
  });

  test('the Markdown of a day carries no markup of a post’s own', async ({ page, request }) => {
    await page.goto(`/${HOSTILE_DAY}`);
    const href = await page.locator(`link[type="text/markdown"][href*="${HOSTILE_DAY}"]`).first().getAttribute('href');
    const markdown = await (await request.get(new URL(String(href)).pathname)).text();

    expect(markdown).toContain('Hostile post 1.');
    expect(markdown).not.toMatch(/(?<!\\)<img/);
    expect(markdown).not.toMatch(/(?<!\\)\]\(javascript:/);
    expect(markdown).not.toMatch(/Publication : javascript:/);
  });
});

test.describe('what an address asks for', () => {
  test('a prefixed address never redirects off the site', async ({ request }) => {
    for (const path of ['/fr-FR//evil.example', '/fr-FR/%2Fevil.example', '/fr-FR/%5Cevil.example']) {
      const answer = await request.get(path, { maxRedirects: 0 });
      const to = answer.headers().location ?? '/';
      expect(new URL(to, 'https://site.example').host, path).toBe('site.example');
    }
  });

  test('a prefixed address still returns to the plain one', async ({ request }) => {
    const answer = await request.get('/fr-FR/mentions-legales?a=1', { maxRedirects: 0 });
    expect(answer.status()).toBe(302);
    expect(answer.headers().location).toBe('/mentions-legales?a=1');
  });

  test('the review does not take its title from words it does not hold', async ({ page }) => {
    await page.goto(`${REVIEW}?onglet=sujets&sujet=Gagnez%20un%20telephone`);
    expect(await page.title()).not.toContain('Gagnez');
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).not.toContain('Gagnez');
    const shared = await page.locator('meta[property="og:url"]').getAttribute('content');
    expect(shared).not.toContain('Gagnez');
  });

  test('a view the review does not hold is not a page', async ({ request }) => {
    for (const view of ['sujets/mot-clef/Gagnez', 'chronologie/semaine/1999-01-04', 'carte/x', 'x']) {
      expect((await request.get(`${REVIEW}/${view}`)).status(), view).toBe(404);
    }
  });

  test('the review keeps the title of a keyword it holds', async ({ page, request }) => {
    const map = await (await request.get('/api/revue-de-l-annee/carte')).json();
    const { regions, outlets } = map.lists[0].map;
    const word = String(regions[0].label);

    await page.goto(`${REVIEW}/sujets/mot-clef/${encodeURIComponent(word)}`);
    await expect(page).toHaveTitle(new RegExp(word));
    const shared = await page.locator('meta[property="og:url"]').getAttribute('content');
    expect(decodeURIComponent(new URL(String(shared)).pathname)).toMatch(new RegExp(`/sujets/mot-clef/${word}$`));

    const handle = String(outlets[0].handle);
    await page.goto(`${REVIEW}/carte/media/${handle}`);
    await expect(page).toHaveTitle(new RegExp(handle.replace(/\./g, '\\.')));
  });

  test('the highlights refuse a day that is none, a span turned round and a decade', async ({
    request,
  }) => {
    const asked = (startDate: string, endDate: string) =>
      request.get('/api/highlights', { params: { startDate, endDate } });

    expect((await asked('hier', 'hier')).status()).toBe(400);
    expect((await asked('2026-02-31', '2026-02-31')).status()).toBe(400);
    expect((await asked('2026-05-02', '2026-05-01')).status()).toBe(400);
    expect((await asked('2016-01-01', '2026-01-01')).status()).toBe(400);
    expect((await asked('2026-05-01', '2026-05-01')).status()).toBe(200);
  });

  test('a list of subjects has an end', async ({ request }) => {
    const sujets = Array.from({ length: 1000 }, (_, i) => i % 50).join(',');
    const answer = await request.get('/api/revue-de-l-annee/carte/publications', {
      params: { sujets },
    });
    expect(answer.status()).toBe(400);
  });

  test('the studio answers nobody it does not know, and no other site', async ({ request }) => {
    expect((await request.get('/api/studio/account')).status()).toBe(401);
    for (const path of ['/api/studio/jobs/claim', '/api/studio/sessions', '/api/tiktok/publish']) {
      const answer = await request.post(path, { data: {}, headers: { 'sec-fetch-site': 'same-origin' } });
      expect(answer.status(), path).toBe(404);
    }
    const forged = await request.post('/api/studio/publications', { data: {}, headers: { 'sec-fetch-site': 'cross-site' } });
    expect(forged.status()).toBe(403);
  });
});
