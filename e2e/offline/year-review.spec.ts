import { test, expect } from '@playwright/test';

// The worker only registers where offline mode is on, so this project serves
// the build with it enabled — see the nuxt-offline webServer in the config.
// What is checked here is what a reader actually gets with the network gone:
// the page they had open, not a notice telling them it is gone.

const REVIEW = '/revue-de-l-annee-2026';

const controlled = (page: import('@playwright/test').Page): Promise<boolean> =>
  page.evaluate(() => Boolean(navigator.serviceWorker.controller));

const settle = async (page: import('@playwright/test').Page, path: string): Promise<void> => {
  await page.goto(path, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
};

test.describe('the year review with the network gone', () => {
  test('is still read, from what the worker kept', async ({ page, context }) => {
    await settle(page, REVIEW);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    expect(await controlled(page), 'no worker took control of the page').toBe(true);

    await context.setOffline(true);
    await page.goto(REVIEW, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    await expect(page.locator('#contenu-principal')).toBeVisible();
    await expect(page.locator('[role="tab"]').first()).toBeVisible();
    // And says so, rather than letting the reader wonder why nothing moves.
    await expect(page.locator('.rdp-offline-notice')).toBeVisible();
    await context.setOffline(false);
  });

  test('is still read at the address a reader was sent, on the list that was kept', async ({
    page,
    context,
  }) => {
    await settle(page, REVIEW);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);

    await context.setOffline(true);
    // The query is the page's state, not another page: it was never fetched
    // under this exact address, and the worker must not fall through.
    await page.goto(`${REVIEW}?onglet=sujets&liste=coop-medias`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    expect(await page.title()).not.toMatch(/Hors connexion/);
    await expect(page.locator('#contenu-principal')).toBeVisible();
    // The list was never fetched: the page opens on the one it holds, and the
    // address says so rather than naming a list that is not on screen.
    await expect(page).toHaveURL(/revue-de-l-annee-2026\/sujets$/);
    await expect(page.locator('.rdp-offline-notice')).toBeVisible();
    await context.setOffline(false);
  });

  test('is still read at a view that was never opened', async ({ page, context }) => {
    await settle(page, REVIEW);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);

    await context.setOffline(true);
    await page.goto(`${REVIEW}/carte`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    await expect(page).toHaveURL(/revue-de-l-annee-2026\/carte$/);
    await expect(page.locator('[role="tab"][aria-selected="true"]')).toHaveText(/carte/i);
    await context.setOffline(false);
  });

  test('says plainly that a year never downloaded cannot be read', async ({ page, context }) => {
    await settle(page, REVIEW);
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);

    await context.setOffline(true);
    await page.goto('/revue-de-l-annee-2025', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);

    expect(await page.title()).toMatch(/Hors connexion/);
    await context.setOffline(false);
  });
});
