import { expect, test } from '@playwright/test';

// The chronology's cards are the map's, and were drawn without the pictures
// the same posts show there.

for (const { edition, address } of [
  { edition: 'French', address: '/fr-FR/revue-de-l-annee-2026/chronologie/semaine/2026-06-08' },
  { edition: 'US', address: '/en-US/year-in-review-2026/timeline/week/2026-06-08' },
]) {
  const pictures = '.rdp-presses__articles [data-test="illustrations"] img';

  test(`a week of the ${edition} timeline is served with its pictures`, async ({ request }) => {
    const served = await (await request.get(address)).text();

    expect(served).toContain('data-test="illustrations"');
  });

  test(`and the next week of it, fetched later, has its own (${edition})`, async ({ page }) => {
    await page.goto(address);
    const before = await page.locator(pictures).first().getAttribute('src');

    await page.locator('[data-test="next"]').first().click();

    await expect(page.locator(pictures).first()).not.toHaveAttribute('src', before ?? '');
  });
}
