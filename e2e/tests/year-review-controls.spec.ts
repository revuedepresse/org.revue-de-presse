import { expect, test, type Page } from '@playwright/test';

// Every control on the review is a promise that something will happen. A
// control that answers nothing reads exactly like a broken page, and the
// reader cannot tell the difference, so each one is pressed here and watched.
test.describe('the year review, under the reader’s thumb', () => {
  test.use({ serviceWorkers: 'block' });

  const whereItStands = async (page: Page) =>
    page.evaluate(() => ({
      search: location.search,
      chosen: [...document.querySelectorAll('.rdp-choice-bar__choice--on')]
        .map((choice) => choice.textContent?.trim())
        .join(' / '),
      tab: document.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim(),
    }));

  test('answers every tab', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[role="tab"][aria-selected="true"]')).toBeAttached();

    for (const tab of ['Chronologie', 'Mots-clefs', 'Carte']) {
      await page.getByRole('tab', { name: tab, exact: true }).click();
      await expect(
        page.locator('[role="tab"][aria-selected="true"]'),
        `pressing ${tab} left another tab selected`,
      ).toHaveText(new RegExp(tab));
      // The panel named by the selected tab must be the one on show, not
      // merely marked. It cannot be asked whether it is visible: the panels
      // are laid out with content-visibility, which reads as hidden. What it
      // can be asked is whether it is the one not hidden, and whether it has
      // anything in it. The panel names its tab, not the other way round.
      const names = await page
        .locator('[role="tab"][aria-selected="true"]')
        .getAttribute('id');
      const panel = page.locator(`[role="tabpanel"][aria-labelledby="${names}"]`);
      await expect(panel).toBeAttached();
      await expect(panel, `the panel ${tab} names is hidden`).not.toHaveAttribute('hidden', /.*/);
      expect(
        (await panel.textContent())?.trim().length ?? 0,
        `the panel ${tab} names has nothing in it`,
      ).toBeGreaterThan(0);
    }
  });

  test('answers every control', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="target"]').first()).toBeAttached();
    await page.waitForTimeout(1500);

    // Each press must leave the page somewhere it was not: a control that
    // changes nothing is the defect this case exists for.
    // Every tab's controls are in the markup; only the open tab's are on
    // screen, so a press is aimed at the panel the reader is looking at.
    const shown = page.locator('.rdp-choice-bar__choice:visible');
    for (const choice of ['Par famille', 'Par volume', 'Coop-médias', '2025']) {
      const before = await whereItStands(page);
      await shown.filter({ hasText: choice }).first().click();
      await page.waitForTimeout(1200);
      const after = await whereItStands(page);
      expect(
        JSON.stringify(after),
        `pressing ${choice} changed nothing: still ${JSON.stringify(before)}`,
      ).not.toEqual(JSON.stringify(before));
    }
  });

  test('presses a tab and a control without shifting what is on screen', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="target"]').first()).toBeAttached();
    await page.waitForTimeout(2000);

    await page.evaluate(() => {
      (window as unknown as { shifting: number }).shifting = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[]) {
          if (!entry.hadRecentInput)
            (window as unknown as { shifting: number }).shifting += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: false });
    });

    await page.locator('.rdp-choice-bar__choice:visible', { hasText: 'Par volume' }).first().click();
    await page.waitForTimeout(1200);
    await page.getByRole('tab', { name: 'Mots-clefs', exact: true }).click();
    await page.waitForTimeout(1200);
    await page.getByRole('tab', { name: 'Carte', exact: true }).click();
    await page.waitForTimeout(1500);

    const shifting = await page.evaluate(
      () => (window as unknown as { shifting: number }).shifting,
    );
    expect(shifting, `rearranging and switching tabs shifts the page ${shifting.toFixed(4)}`)
      .toBeLessThanOrEqual(0.05);
  });
});
