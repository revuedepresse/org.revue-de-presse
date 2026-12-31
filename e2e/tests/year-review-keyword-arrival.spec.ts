import { expect, test } from '@playwright/test';

// A keyword named in the address: the reader is sent one, or presses one on
// the map and is carried to the reading that holds it. Either way the row
// has to be on screen when they arrive, and reaching it by address never
// scrolled — the row was marked where it stood, below the fold, so the
// keyword was found and unreachable at once.
test.describe('the year review, arriving at a keyword by its address', () => {
  test.use({ serviceWorkers: 'block' });

  test('puts the keyword the address names on screen', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026?onglet=sujets&liste=fr');

    const rows = page.locator('tr[id^="sujet-"]');
    await expect(rows.first()).toBeAttached();

    // A keyword far enough down the table that nothing but a scroll puts it
    // on screen: arriving at the first row proves nothing.
    const named = await page.evaluate(() => {
      const all = [...document.querySelectorAll('tr[id^="sujet-"]')];
      const low = all[Math.min(all.length - 1, Math.max(8, Math.floor(all.length / 2)))];
      const word = low?.querySelector('[data-test="subject-name"]')?.textContent?.trim() ?? '';
      return { id: low?.id ?? '', word, of: all.length };
    });

    test.skip(named.word === '', 'the table carried no keyword to arrive at');

    await page.goto(
      `/revue-de-l-annee-2026?onglet=sujets&liste=fr&sujet=${encodeURIComponent(named.word)}`,
    );

    // The id is sujet-<digits>, so it needs no escaping — and CSS.escape
    // lives in the browser, not in the context this selector is built in.
    const row = page.locator(`#${named.id}`);
    await expect(row).toBeAttached();

    // In view, not merely present: the defect left it attached and marked.
    await expect
      .poll(
        async () =>
          row.evaluate((node) => {
            const box = node.getBoundingClientRect();
            return box.top >= 0 && box.bottom <= window.innerHeight;
          }),
        { timeout: 8000, message: 'the keyword the address named stayed off screen' },
      )
      .toBe(true);
  });
});
