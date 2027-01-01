import { expect, test } from '@playwright/test';

// A week of the timeline was a place a reader could reach and never name.
// The position lived inside the component, so a link opened on the first
// week whatever the sender was reading, and Back left the review entirely.

const heading = (page: import('@playwright/test').Page) =>
  page.locator('.rdp-presses__week-label').first();

const periodIn = (page: import('@playwright/test').Page) =>
  /\/(?:week|month)\/([^/]+)/.exec(new URL(page.url()).pathname)?.[1];

test.describe('walking and sending the timeline', () => {
  test('names the week in the address when the reader moves', async ({ page }) => {
    await page.goto('/en-US/year-in-review-2026');
    await expect(page.getByRole('tab').first()).toBeVisible();

    await page.locator('[data-test="next"]').first().click();
    await page.waitForTimeout(400);

    const named = periodIn(page);
    expect(named, 'the week a reader walked to is in the address').toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  test('opens on the week a link names', async ({ page }) => {
    await page.goto('/en-US/year-in-review-2026/timeline/week/2026-08-17');
    await expect(page.getByRole('tab').first()).toBeVisible();
    await page.waitForTimeout(400);

    await expect(heading(page)).toContainText('August 17, 2026');
  });

  test('the same week reads in French under the other edition', async ({ page }) => {
    await page.goto('/fr-FR/revue-de-l-annee-2026/chronologie/semaine/2026-08-17');
    await expect(page.getByRole('tab').first()).toBeVisible();
    await page.waitForTimeout(400);

    await expect(heading(page)).toContainText('17 août 2026');
  });

  test('Back walks the weeks rather than leaving the review', async ({ page }) => {
    await page.goto('/en-US/year-in-review-2026/timeline/week/2026-08-17');
    await expect(page.getByRole('tab').first()).toBeVisible();

    await page.locator('[data-test="next"]').first().click();
    await page.waitForTimeout(500);
    const walked = periodIn(page);
    expect(walked).not.toBe('2026-08-17');

    await page.goBack();
    await page.waitForTimeout(500);

    expect(periodIn(page)).toBe('2026-08-17');
    await expect(heading(page)).toContainText('August 17, 2026');
  });

  test('a month is named as a month, and opens as one', async ({ page }) => {
    await page.goto('/en-US/year-in-review-2026');
    await expect(page.getByRole('tab').first()).toBeVisible();

    await page.getByRole('radio', { name: /month/i }).first().click({ force: true });
    await page.waitForTimeout(500);

    expect(periodIn(page)).toMatch(/^\d{4}-\d{2}$/);
  });

  test('an address naming no week it knows opens the review rather than nothing', async ({
    page,
  }) => {
    await page.goto('/en-US/year-in-review-2026?semaine=pas-une-date');
    await expect(page.getByRole('tab').first()).toBeVisible();
    await expect(heading(page)).toBeVisible();
  });

  test('a week somebody sends is served with its posts', async ({ request }) => {
    const answer = await request.get('/en-US/year-in-review-2026/timeline/week/2026-08-17');
    expect(await answer.text()).toContain('data-testid="post-card"');
  });

  test('Back from the first step returns to the week the review opens on', async ({ page }) => {
    await page.goto('/en-US/year-in-review-2026');
    await expect(page.getByRole('tab').first()).toBeVisible();
    const opening = await heading(page).textContent();

    await page.locator('[data-test="next"]').first().click();
    await expect(page).toHaveURL(/\/timeline\/week\//);
    await expect(heading(page)).not.toHaveText(opening ?? '');
    await page.goBack();

    await expect(heading(page)).toHaveText(opening ?? '');
    expect(new URL(page.url()).pathname).toBe('/en-US/year-in-review-2026');
  });
});

test.describe('every choice is a step of the browser’s history', () => {
  test('Back and Forward walk the tab, the grouping and the keyword', async ({ page }) => {
    const US = '/en-US/year-in-review-2026';
    const at = (path: RegExp) => expect(page).toHaveURL(path);
    await page.goto(US);
    await expect(page.getByRole('tab').first()).toBeVisible();

    await page.getByRole('radio', { name: /month/i }).first().click({ force: true });
    await at(/\/timeline\/month\/\d{4}-\d{2}$/);
    await page.getByRole('tab', { name: /keywords/i }).click();
    await at(/\/topics\/month\/\d{4}-\d{2}$/);

    await page.goBack();
    await at(/\/timeline\/month\/\d{4}-\d{2}$/);
    await page.goBack();
    await at(new RegExp(`${US}$`));
    await expect(page.getByRole('radio', { name: /week/i }).first()).toBeChecked();
    await page.goForward();
    await at(/\/timeline\/month\/\d{4}-\d{2}$/);
  });
});

test.describe('how the map is drawn is in its address', () => {
  const choose = (page: import('@playwright/test').Page, value: string) =>
    page.locator(`.rdp-topic-map label:has(input[value="${value}"])`).click();
  const drawn = (page: import('@playwright/test').Page, how: string) =>
    expect(page.locator(`svg[data-arrangement="${how}"]`)).toBeVisible();

  test('the arrangement and the investors, in French', async ({ page }) => {
    const MAP = '/fr-FR/revue-de-l-annee-2026/carte';
    const at = (after: string) => expect(page).toHaveURL(new RegExp(`${MAP}${after}$`));
    await page.goto(MAP);
    await drawn(page, 'reading');

    await choose(page, 'families');
    await at('/par-famille');
    await choose(page, 'hidden');
    await at('/par-famille/sans-actionnaires');
    await expect(page.locator('[data-test="holder"]')).toHaveCount(0);

    await page.getByRole('tab', { name: /mots-clefs/i }).click();
    await expect(page).toHaveURL(/\/sujets$/);
    await page.getByRole('tab', { name: /carte/i }).click();
    await at('/par-famille/sans-actionnaires');
    await drawn(page, 'families');

    await page.goBack();
    await page.goBack();
    await page.goBack();
    await at('/par-famille');
    await expect(page.locator('[data-test="holder"]').first()).toBeVisible();
    await page.goBack();
    await at('');
    await drawn(page, 'reading');
  });

  test('a map somebody sends opens as it was drawn', async ({ page }) => {
    await page.goto('/en-US/year-in-review-2026/map/by-volume');
    await drawn(page, 'volume');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/year-in-review-2026$/);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', /\/year-in-review-2026\/map$/);

    await page.goto('/fr-FR/revue-de-l-annee-2026/carte/par-actionnaire');
    await drawn(page, 'holders');
  });
});

test.describe('the addresses shared before the views had paths', () => {
  const FR = '/fr-FR/revue-de-l-annee-2026';
  const COOP = `${FR}/medias-societaires-coop-medias`;
  const BOTH = 'presse-francaise-et-medias-societaires-coop-medias';

  for (const [from, to] of [
    [FR, undefined],
    [`${COOP}?liste=${BOTH}&onglet=chronologie&sujet=Macron`, `${FR}/${BOTH}/chronologie/mot-clef/Macron`],
    [
      `${COOP}?liste=${BOTH}&onglet=carte&sujet=Macron&par=month&semaine=2026-01`,
      `${FR}/${BOTH}/carte/mois/2026-01/mot-clef/Macron`,
    ],
    [`${COOP}?liste=${BOTH}&onglet=sujets&&par=month&semaine=2026-01`, `${FR}/${BOTH}/sujets/mois/2026-01`],
    ['/en-US/year-in-review-2025?onglet=chronologie', undefined],
    ['/en-US/year-in-review-2026?onglet=chronologie', undefined],
    ['/en-US/live', undefined],
  ] as const) {
    test(`${from} still opens`, async ({ request }) => {
      const first = await request.get(from, { maxRedirects: 0 });
      expect(first.status()).toBe(to === undefined ? 200 : 301);
      if (to === undefined) return;

      expect(first.headers().location).toBe(to);
      expect((await request.get(to, { maxRedirects: 0 })).status()).toBe(200);
    });
  }
});

// The host in front puts the query back behind the path it redirects to.
test('a retired query left behind the path is cleared, and what is not the review’s is kept', async ({
  page,
}) => {
  const view = '/fr-FR/revue-de-l-annee-2026/carte/mois/2026-01/mot-clef/Macron';
  await page.goto(`${view}?onglet=carte&sujet=Macron&par=month&semaine=2026-01&utm_source=x`);
  await expect(page).toHaveURL(new RegExp(`${view}\\?utm_source=x$`));
  await page.goto('/en-US/year-in-review-2026?onglet=chronologie');
  await expect(page).toHaveURL(/\/en-US\/year-in-review-2026$/);
});

// The list of views is held against the redirects and the maps, one view
// at a time, by nuxt/sitemap/review-coverage.spec.ts. This asks the server for
// one of each kind.
test('one view of each kind is served at its own address', async ({ request }) => {
  for (const path of [
    '/fr-FR/revue-de-l-annee-2026/chronologie/semaine/2025-12-29',
    '/fr-FR/revue-de-l-annee-2025/chronologie/mois/2025-03',
    '/fr-FR/revue-de-l-annee-2026/sujets/mot-clef/d%C3%A9c%C3%A8s',
    '/fr-FR/revue-de-l-annee-2026/medias-societaires-coop-medias/carte/mot-clef/%C3%A9l%C3%A8ves',
    '/fr-FR/revue-de-l-annee-2026/carte/media/afp.com',
    '/fr-FR/revue-de-l-annee-2026/carte/actionnaire/xavier-niel',
    '/en-US/year-in-review-2025/map/keyword/Cartoon',
    '/en-US/year-in-review-2026/map/outlet/19thnews.org',
  ]) {
    const answer = await request.get(path, { maxRedirects: 0 });
    expect(answer.status(), path).toBe(200);
    const html = await answer.text();
    expect(html, path).toContain(`property="og:url" content="https://revue-de-presse.org${path}"`);
    const kept = /\/(?:semaine|mois|week|month)\//.test(path) ? path : path.replace(/(-20\d\d(?:\/medias-[^/]+)?)\/.*/, '$1');
    expect(html, path).toContain(`rel="canonical" href="https://revue-de-presse.org${kept}"`);
  }
});
