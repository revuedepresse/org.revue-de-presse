import { test, expect, type Page, type Request } from '@playwright/test';
import { appShell, hydrated } from '../support/selectors';

// The sign-up form is a plain HTML POST to the API. Intercept it so the test
// reads exactly what the browser sends, without leaving the mock setup.
const SUBSCRIBE_URL = 'https://api.revue-de-presse.org/newsletter/subscribe';

async function submitAndCapture(page: Page): Promise<URLSearchParams> {
  let posted: Request | undefined;
  await page.route(SUBSCRIBE_URL, async (route) => {
    posted = route.request();
    await route.fulfill({ status: 200, contentType: 'text/html', body: '<p>ok</p>' });
  });
  await page.locator('#newsletter-email').fill('reader@example.org');
  await page.locator('.rdp-newsletter-page__submit').click();
  await expect.poll(() => posted).toBeDefined();
  expect(posted!.method()).toBe('POST');
  return new URLSearchParams(posted!.postData() ?? '');
}

const radio = (page: Page, edition: string) =>
  page.locator(`.rdp-newsletter-page input[type="radio"][name="edition"][value="${edition}"]`);

test.describe('/lettre-quotidienne', () => {
  test('offers French media, Coop-médias, both in one letter or both letters, both letters checked', async ({ page }) => {
    await page.goto('/lettre-quotidienne');
    await expect(appShell(page)).toBeVisible();
    await hydrated(page);
    await expect(page.locator('.rdp-newsletter-page input[type="radio"][name="edition"]')).toHaveCount(4);
    await expect(radio(page, 'both')).toBeChecked();
    await expect(page.locator('.rdp-newsletter-page')).toContainText('Un seul e-mail de confirmation');
  });

  test('choosing a letter moves neither the heading, the intro nor the form', async ({ page }) => {
    await page.goto('/lettre-quotidienne');
    await expect(appShell(page)).toBeVisible();
    await hydrated(page);
    // Positions in the page, not the viewport: checking a radio may scroll it into view.
    const boxes = async () =>
      page.evaluate(() =>
        ['.rdp-newsletter-page h1', '.rdp-newsletter-page h1 + p', '#newsletter-email', '.rdp-newsletter-page__submit'].map((selector) => {
          const r = document.querySelector(selector)!.getBoundingClientRect();
          return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height };
        }),
      );
    const before = await boxes();
    for (const edition of ['fr', 'coop-medias', 'fr-coop-medias', 'both']) {
      await radio(page, edition).check();
      await expect(page.locator('.rdp-newsletter-page')).toHaveAttribute('data-edition', edition);
      expect(await boxes()).toEqual(before);
    }
  });

  test('posts an OpenPGP key only when one is typed behind its toggle', async ({ page }) => {
    await page.goto('/lettre-quotidienne');
    await expect(appShell(page)).toBeVisible();
    await hydrated(page);
    const field = page.locator('#newsletter-openpgp');
    await expect(field).toBeHidden();
    await page.locator('.rdp-newsletter-page__openpgp summary').click();
    await field.fill('0123 4567');
    expect((await submitAndCapture(page)).get('openpgp')).toBe('0123 4567');
  });

  for (const edition of ['fr', 'coop-medias', 'fr-coop-medias', 'both']) {
    test(`posts edition=${edition} when that letter is chosen`, async ({ page }) => {
      await page.goto('/lettre-quotidienne');
      await expect(appShell(page)).toBeVisible();
    await hydrated(page);
      await radio(page, edition).check();
      await expect(page.locator('.rdp-newsletter-page')).toHaveAttribute('data-edition', edition);
      const body = await submitAndCapture(page);
      expect(body.getAll('edition')).toEqual([edition]);
      expect(body.get('email')).toBe('reader@example.org');
      expect(body.get('website')).toBe('');
    });
  }
});

test('/lettre-quotidienne-coop-medias opens on the Coop-médias letter', async ({ page }) => {
  await page.goto('/lettre-quotidienne-coop-medias');
  await expect(appShell(page)).toBeVisible();
    await hydrated(page);
  await expect(radio(page, 'coop-medias')).toBeChecked();
  const body = await submitAndCapture(page);
  expect(body.getAll('edition')).toEqual(['coop-medias']);
});

test('the invitation under the Google Play badge leads to the choice of letters', async ({ page }) => {
  await page.goto('/');
  await expect(appShell(page)).toBeVisible();
    await hydrated(page);
  await page.locator('.rdp-banner-about__newsletter-link').first().click();
  await expect(page).toHaveURL(/\/lettre-quotidienne$/);
  await expect(radio(page, 'both')).toBeChecked();
});

test('both letters are reachable, and neither is in the sitemap yet', async ({ request }) => {
  for (const path of ['/lettre-quotidienne', '/lettre-quotidienne-coop-medias']) {
    expect((await request.get(path, { maxRedirects: 0 })).status()).toBe(200);
  }
  const index = await (await request.get('/sitemap_index.xml')).text();
  const files = [...index.matchAll(/<loc>([^<]+)<\/loc>/g)].map((found) => new URL(found[1] ?? '').pathname);
  expect(files).toHaveLength(4);
  const sitemap = (await Promise.all(files.map(async (file) => (await request.get(file)).text()))).join('');
  expect(sitemap).toContain('/sources');
  expect(sitemap).not.toContain('lettre-quotidienne');
});
