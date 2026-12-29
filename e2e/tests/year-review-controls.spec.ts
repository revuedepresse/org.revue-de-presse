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

// Arranging by holder moves the titles. It must not crush the subjects: the
// map is still the subjects, and an arrangement that gathers them all into
// one corner answers its question by destroying the drawing.
test.describe('the year review, arranged by who holds the titles', () => {
  test.use({ serviceWorkers: 'block' });

  const spread = async (page: Page) =>
    page.evaluate(() => {
      const first = document.querySelector('[data-test="dot"]');
      const plot = first?.closest('svg');

      if (!plot) return { tall: 0, wide: 0, height: 1, width: 1 };

      const [, , width, height] = (plot.getAttribute('viewBox') ?? '0 0 1 1')
        .split(' ')
        .map(Number);
      const at = [...plot.querySelectorAll('[data-test="dot"]')].map((dot) => ({
        x: Number(dot.getAttribute('cx')),
        y: Number(dot.getAttribute('cy')),
      }));

      return {
        tall: Math.max(...at.map((one) => one.y)) - Math.min(...at.map((one) => one.y)),
        wide: Math.max(...at.map((one) => one.x)) - Math.min(...at.map((one) => one.x)),
        height: height ?? 1,
        width: width ?? 1,
      };
    });

  test('keeps the subjects spread over the drawing', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="dot"]').first()).toBeVisible();
    await page.waitForTimeout(4000);

    const before = await spread(page);

    const choices = page.locator('[data-test="arrangement"] input[type="radio"]');
    await choices.nth((await choices.count()) - 1).check();
    await expect(page.locator('svg[data-arrangement="holders"]')).toBeAttached();
    await page.waitForTimeout(5000);

    const after = await spread(page);

    // Half of what the subjects covered before is the floor: the arrangement
    // may gather them, never fold them into a band.
    expect(
      after.tall,
      `the subjects covered ${before.tall.toFixed(0)} of ${before.height} and now cover ${after.tall.toFixed(0)}`,
    ).toBeGreaterThan(before.tall / 2);
  });
});

test.describe('a holder stands by the titles it holds', () => {
  test('its ties stay short, in every arrangement', async ({ page }) => {
    // A holder drawn far from its own titles reads as unrelated to them,
    // which is the one thing the drawing exists to say.
    await page.goto('/fr-FR/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await page.waitForSelector('[data-test="holder"]');
    await page.waitForTimeout(5000);

    const median = async (): Promise<number> =>
      page.evaluate(() => {
        const lengths = [...document.querySelectorAll('[data-test="holding-tie"] line')]
          .map((line) =>
            Math.hypot(
              Number(line.getAttribute('x2')) - Number(line.getAttribute('x1')),
              Number(line.getAttribute('y2')) - Number(line.getAttribute('y1')),
            ),
          )
          .sort((a, b) => a - b);

        return lengths[Math.floor(lengths.length / 2)] ?? 0;
      });

    expect(await median()).toBeLessThan(20);

    // By value, not by name: the narrow layout gives each arrangement a
    // shorter label than the wide one does.
    await page
      .locator('[data-test="arrangement"] label:has(input[value="families"])')
      .click();
    await page.waitForTimeout(5000);

    expect(await median()).toBeLessThan(20);
  });
});
