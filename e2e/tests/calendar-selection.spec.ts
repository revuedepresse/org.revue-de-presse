import { test, expect } from '@playwright/test';
import { hydrated } from '../support/selectors';

// `/` is rendered by the server and then hydrated by the browser, and the two
// do not share a timezone. For part of every day they land on different dates.
// When they disagreed, the server's cell kept its selected class while the
// hydrated client marked a different one, and the next navigation cleared only
// the cell the client believed was selected — leaving two days highlighted.
//
// The world spans more than 24 hours, so at any instant some timezone differs
// from the server's. These two are the extremes: whatever the clock says when
// this runs, at least one of them disagrees with the server.
for (const timezoneId of ['Pacific/Kiritimati', 'Pacific/Midway']) {
  test.describe(`a visitor in ${timezoneId}`, () => {
    test.use({ timezoneId });

    test('sees exactly one day selected, on arrival and after choosing another', async ({
      page,
    }, testInfo) => {
      test.skip(
        testInfo.project.name.includes('mobile'),
        'the calendar is not rendered at mobile widths — it lives behind the dock sheet',
      );

      await page.goto('/');
      await hydrated(page);
      const selected = page.locator('.rdp-date-grid__cell--selected');
      await expect(selected, 'more than one day selected on arrival').toHaveCount(1);

      // A month may have no other published day yet: the one before has them all.
      const another = page
        .locator('.rdp-date-grid__cell:not(.rdp-date-grid__cell--selected):not([data-other-month])')
        .filter({ has: page.locator('a[href*="/actualites-du-"]') });
      if ((await another.count()) === 0) {
        await page.locator('.rdp-calendar-month-bar__btn--prev').first().click();
      }
      const date = await another.first().getAttribute('data-date');
      await another.first().locator('a').click();
      await page.waitForURL(`**/${date}/**`, { timeout: 10_000 });

      await expect(selected, 'the previous selection was left behind').toHaveCount(1);
      await expect(selected).toHaveAttribute('data-date', String(date));
    });

    test('can choose the latest day the site has published', async ({ page }, testInfo) => {
      test.skip(
        testInfo.project.name.includes('mobile'),
        'the calendar is not rendered at mobile widths — it lives behind the dock sheet',
      );

      // Which days may be chosen is the site's business, not the visitor's
      // clock. A visitor far enough west used to see the latest published day
      // greyed out and blank; one far enough east could reach a day that had
      // not been published.
      await page.goto('/');

      const selected = page.locator('.rdp-date-grid__cell--selected');
      await expect(selected).toHaveCount(1);

      // The selected day is the latest published one, so it must be offered as
      // a real, dated, enabled cell.
      await expect(selected, 'the latest published day renders no date').not.toHaveText('');
      await expect(selected).not.toHaveAttribute('data-future', 'true');
      await expect(selected).not.toHaveAttribute('aria-disabled', 'true');
    });
  });
}
