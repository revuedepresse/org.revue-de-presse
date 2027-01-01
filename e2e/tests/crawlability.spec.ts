import { test, expect } from '@playwright/test';
import { hydrated } from '../support/selectors';

// What a crawler is given to work with. Two things decided whether the archive
// could be indexed at all, and the site had neither: an internal link pointing
// at a dated page, and a title that told one dated page from another.
//
// All 1 954 HTML addresses shared a single <title> and a single description
// inherited from nuxt.config.ts, and not one <a href> anywhere led to a dated
// page — the calendar was a grid of <td> elements with click handlers. So every
// archive page was an orphan that only the sitemap named, wearing the same
// title as the other 1 953. A sitemap reports that a page exists; a link is
// what says it is worth reading.

const DAY = '/2025-03-04/actualites-du-mardi-4-mars-2025';
const OTHER_DAY = '/2025-03-05/actualites-du-mercredi-5-mars-2025';

test.describe('a crawler reading a dated page', () => {
  test('finds links to other dated pages, not just a sitemap entry', async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name.includes('mobile'),
      'the calendar is not rendered at mobile widths — it lives behind the dock sheet',
    );

    await page.goto(DAY);
    const dated = page.locator('a[href^="/20"][href*="/actualites-du-"]');
    const count = await dated.count();
    expect(count, 'a dated page must link to other dated pages').toBeGreaterThan(20);
  });

  test('those links resolve to the page they name', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name.includes('mobile'), 'calendar is desktop-only');

    await page.goto(DAY);
    const href = await page
      .locator(`a[href^="${OTHER_DAY}"]`)
      .first()
      .getAttribute('href');
    expect(href, 'the next day should be linked').toBeTruthy();

    const response = await request.get(href!);
    expect(response.status()).toBe(200);
  });

  test('keeps the chosen publisher list in the links it offers', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.includes('mobile'), 'calendar is desktop-only');

    await page.goto(`${DAY}/medias-societaires-coop-medias`);
    const href = await page
      .locator('a[href*="/actualites-du-"]')
      .first()
      .getAttribute('href');
    expect(href).toMatch(/\/medias-societaires-coop-medias$/);
    expect(href).not.toMatch(/[?&](liste|classement)=/);
  });

  test('still treats a click as a view swap, not a page load', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name.includes('mobile'), 'calendar is desktop-only');

    await page.goto(DAY);
    // Until the client has taken the markup over, the link is a plain href and
    // a click on it is the page load this test is asserting does not happen.
    await hydrated(page);
    // A full navigation would rebuild the document; an in-page move does not.
    await page.evaluate(() => {
      (window as unknown as { __kept: boolean }).__kept = true;
    });
    await page.locator(`a[href^="${OTHER_DAY}"]`).first().click();
    await page.waitForURL(new RegExp(OTHER_DAY.replace(/\//g, '\\/')), { timeout: 10_000 });
    const kept = await page.evaluate(
      () => (window as unknown as { __kept?: boolean }).__kept === true,
    );
    expect(kept, 'the document was rebuilt — the href was followed').toBe(true);
  });
});

test.describe('the way through the archive without a script', () => {
  test('a day leads to the days around it and to its month, at any width', async ({ request }) => {
    const html = await (await request.get(OTHER_DAY)).text();
    const nav = /<nav class="rdp-day-navigation".*?<\/nav>/s.exec(html)?.[0] ?? '';
    expect(nav).toContain(`href="${DAY}"`);
    expect(nav).toContain('href="/2025-03-06/actualites-du-jeudi-6-mars-2025"');
    expect(nav).toContain('href="/archives/2025-03"');
  });

  test('the first day leads to no day before it', async ({ request }) => {
    const html = await (await request.get(DAY)).text();
    expect(html).not.toContain('actualites-du-lundi-3-mars-2025');
  });

  test('a month leads to each of its days', async ({ request }) => {
    const answer = await request.get('/archives/2025-03/medias-societaires-coop-medias');
    expect(answer.status()).toBe(200);
    const html = await answer.text();
    expect(html).toContain(`href="${DAY}/medias-societaires-coop-medias"`);
    expect(html).toContain('href="/2025-03-31/actualites-du-lundi-31-mars-2025/medias-societaires-coop-medias"');
    expect(html).toContain('rel="canonical" href="https://revue-de-presse.org/archives/2025-03/medias-societaires-coop-medias"');
  });

  test('a month the archive does not hold is not a page', async ({ request }) => {
    for (const path of ['/archives/2025-02', '/archives/2025-13', '/archives/2025-03/inconnue']) {
      expect((await request.get(path)).status(), path).toBe(404);
    }
  });
});

test.describe('the titles and descriptions a search result would show', () => {
  test('give each day a title of its own', async ({ page }) => {
    await page.goto(DAY);
    const first = await page.title();
    await page.goto(OTHER_DAY);
    const second = await page.title();

    expect(first).not.toBe(second);
    expect(first).toContain('4 mars 2025');
    expect(second).toContain('5 mars 2025');
  });

  test('give each day a description naming that day', async ({ page }) => {
    await page.goto(DAY);
    const description = await page
      .locator('meta[name="description"]')
      .getAttribute('content');
    expect(description).toContain('mardi 4 mars 2025');
    expect(description).toContain('parmi les plus relayées');
  });

  test('tell the publisher lists apart', async ({ page }) => {
    await page.goto(DAY);
    const standard = await page.title();
    await page.goto(`${DAY}?liste=coop-medias`);
    const coop = await page.title();

    expect(coop).not.toBe(standard);
    expect(coop).toContain('Coop-médias');
  });

  test('give the home page a title that is not a dated one', async ({ page }) => {
    await page.goto('/');
    const title = await page.title();
    expect(title).not.toMatch(/\d{4}/);
    expect(title).toContain('Revue de presse');
  });

  test('give the pages that are not days a title each', async ({ page }) => {
    const titles: string[] = [];
    for (const path of ['/sources', '/mentions-legales', '/conditions-utilisation', '/nous-soutenir']) {
      await page.goto(path);
      titles.push(await page.title());
    }
    expect(new Set(titles).size, 'two static pages share a title').toBe(titles.length);
  });
});
