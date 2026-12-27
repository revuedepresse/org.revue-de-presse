import { test, expect } from '@playwright/test';

// The page is served with the quotes of the period it opens on and nothing
// else: a year of them is 440 KB. Reading any other week therefore depends on
// the page fetching the year the moment a reader moves, so that is what this
// checks — the move, and the quotes that have to follow it.
test.describe('the year review, week by week', () => {
  test('opens on a week whose quotes are there to read', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();

    const quotes = page.locator('.rdp-presses__week .rdp-presses__quote');
    await expect(quotes.first()).toBeVisible();
    expect(await quotes.count()).toBeGreaterThan(3);
  });

  test('reads another week once the reader moves to it', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();

    const label = page.locator('.rdp-presses__week-label');
    const opened = await label.innerText();

    await page.locator('.rdp-presses__slider').fill('40');
    await expect(label).not.toHaveText(opened);

    // The quotes of a week nobody had asked for: these arrive with the year,
    // fetched because the reader moved.
    const quotes = page.locator('.rdp-presses__week .rdp-presses__quote');
    await expect(quotes.first()).toBeVisible({ timeout: 10_000 });
    expect(await quotes.count()).toBeGreaterThan(3);
    await expect(page.locator('.rdp-presses__source').first()).toHaveAttribute('href', /bsky\.app/);
  });

  test('walks on to the next week without asking for the year again', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (call) => {
      if (call.url().includes('/api/revue-de-l-annee/deux-presses')) asked.push(call.url());
    });

    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await page.locator('.rdp-presses__slider').fill('40');
    await expect(page.locator('.rdp-presses__week .rdp-presses__quote').first()).toBeVisible({
      timeout: 10_000,
    });
    await page.locator('.rdp-presses__slider').fill('41');
    await page.locator('.rdp-presses__slider').fill('42');

    expect(asked.filter((url) => !url.includes('ouverture'))).toHaveLength(1);
  });
});

test.describe('the year review, family by family', () => {
  const openTopics = async (page: import('@playwright/test').Page): Promise<void> => {
    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await page.getByRole('tab', { name: /sujets/i }).click();
    await expect(page.locator('[data-test="family-row"]').first()).toBeVisible();
  };

  test('opens the publications a family gathers, from the family’s own count', async ({ page }) => {
    await openTopics(page);

    const family = page.locator('[data-test="family-row"]').first();
    await family.locator('[data-test="open-publications"]').first().click();

    const cards = page.locator('[data-test="publications"] [data-testid="post-card"]');
    await expect(cards.first()).toBeVisible({ timeout: 15_000 });
    expect(await cards.count()).toBeGreaterThan(1);
  });

  test('folds a family away and opens it again', async ({ page }) => {
    await openTopics(page);

    const subjects = page.locator('[data-test="subject-row"]');
    const whole = await subjects.count();
    expect(whole).toBeGreaterThan(1);

    const fold = page.locator('[data-test="fold-family"]').first();
    await fold.click();
    await expect(fold).toHaveAttribute('aria-expanded', 'false');
    const folded = await subjects.count();
    expect(folded).toBeLessThan(whole);

    await fold.click();
    await expect(fold).toHaveAttribute('aria-expanded', 'true');
    expect(await subjects.count()).toBe(whole);
  });
});
