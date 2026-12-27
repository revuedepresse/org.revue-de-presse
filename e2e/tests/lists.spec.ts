import { test, expect, type Page } from '@playwright/test';
import { appShell, postCards, hydrated } from '../support/selectors';

const DAY = '/2026-05-01/actualites-du-vendredi-1-mai-2026';
const LABELS = ['Médias français', 'Coop-médias', 'Médias français + Coop-médias'];

// The entries are links, not buttons and not listbox options. The listbox
// role promised arrow keys that were never implemented, so it went rather
// than gaining a roving-focus implementation to maintain; and choosing a list
// is navigation — it changes the address — so a button could not do it
// without a script, which is what made it a link.
const listOption = (page: Page, label: string) =>
  page.getByRole('link').filter({
    has: page.locator('.rdp-snapshots-list__item-label', { hasText: new RegExp(`^${label.replace(/\+/g, '\\+')}$`) }),
  });

test('offers both lists together and asks the API for the combined list', async ({ page, isMobile }) => {
  await page.goto(DAY);
  await expect(appShell(page)).toBeVisible();
  await hydrated(page);

  const openLists = async () => {
    if (isMobile) await page.locator('.rdp-calendar-action-bar__filters').click();
  };
  await openLists();
  for (const label of LABELS) {
    await expect(listOption(page, label)).toBeVisible();
  }

  const highlights = page.waitForRequest(
    (r) => r.url().includes('/api/highlights') && r.url().includes('list=presse-francaise-et-medias-societaires-coop-medias'),
  );
  await listOption(page, 'Médias français + Coop-médias').click();
  await highlights;
  await expect(page).toHaveURL(new RegExp(`${DAY}/presse-francaise-et-medias-societaires-coop-medias$`));
  await expect(page).not.toHaveURL(/[?&](liste|classement)=/);

  await openLists();
  await expect(listOption(page, 'Médias français + Coop-médias')).toHaveAttribute('aria-current', 'true');

  expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toMatch(
    new RegExp(`${DAY}/presse-francaise-et-medias-societaires-coop-medias$`),
  );
});

test('the server renders the list the path names, on the very first visit', async ({ request }) => {
  const html = await (await request.get(`${DAY}/medias-societaires-coop-medias`)).text();
  expect(html).toContain('[liste medias-societaires-coop-medias]');
  expect(html).toContain('Coop-médias');
});

test('the retired query spelling answers a single 301 to the path', async ({ request }) => {
  const response = await request.get(`${DAY}?liste=coop-medias&utm_source=lettre`, {
    maxRedirects: 0,
  });
  expect(response.status()).toBe(301);
  expect(response.headers()['location']).toBe(`${DAY}/medias-societaires-coop-medias?utm_source=lettre`);
});

test('a retired query that moves the path resolves in one hop', async ({ request }) => {
  for (const from of [`${DAY}?liste=coop-medias`, `${DAY}?classement=premiere-mesure`]) {
    const redirect = await request.get(from, { maxRedirects: 0 });
    expect(redirect.status(), `${from} should redirect`).toBe(301);
    expect(redirect.headers()['location'], `${from} keeps a retired parameter`).not.toMatch(
      /\b(liste|classement)=/,
    );

    const landed = await request.get(from);
    expect(landed.status(), `${from} does not land on a page`).toBe(200);
  }
});

test('a retired query that names what the path already says is answered, not redirected', async ({
  page,
}) => {
  for (const from of [`${DAY}?liste=fr`, `${DAY}/medias-societaires-coop-medias?liste=coop-medias`]) {
    const response = await page.goto(from);
    expect(response?.status(), `${from} should be answered`).toBe(200);
    expect(
      await page.locator('link[rel="canonical"]').getAttribute('href'),
      `${from} names a canonical carrying a query`,
    ).not.toMatch(/[?&](liste|classement)=/);
  }
});

test('the highlights proxy forwards a list other than the French media', async ({ request }) => {
  const body = await (await request.get('/api/highlights?startDate=2026-05-01&endDate=2026-05-01&list=coop-medias')).json();
  expect(body.statuses.length).toBeGreaterThan(0);
  for (const status of body.statuses) expect(status.text).toContain('[liste medias-societaires-coop-medias]');
});

test('the French media need no list: the proxy names none', async ({ request }) => {
  const body = await (await request.get('/api/highlights?startDate=2026-05-01&endDate=2026-05-01')).json();
  expect(body.statuses.length).toBeGreaterThan(0);
  for (const status of body.statuses) expect(status.text).not.toContain('[liste ');
});

test('the posts and their sources follow the selected list', async ({ page, isMobile }) => {
  await page.goto(`${DAY}/medias-societaires-coop-medias`);
  await expect(appShell(page)).toBeVisible();
  await hydrated(page);
  await expect(postCards(page).first()).toContainText('[liste medias-societaires-coop-medias]');
  if (isMobile) await page.locator('.rdp-calendar-action-bar__filters').click();
  await expect(listOption(page, 'Coop-médias')).toHaveAttribute('aria-current', 'true');
});
