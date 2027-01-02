import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const PAGE = '/studio/e2e-address';

async function enter(context: BrowserContext, page: Page, baseURL: string | undefined, how = ''): Promise<void> {
  await context.addCookies([
    { name: 'studio_session', value: `e2e-${how}-${crypto.randomUUID()}`, domain: new URL(baseURL ?? '').hostname, path: '/api/studio', httpOnly: true, secure: true, sameSite: 'Lax' },
  ]);
  await page.goto(PAGE);
}

async function makeVideo(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Add the day before' }).click();
  await expect(page.locator('.studio-posts input')).toHaveCount(6);
  for (const box of await page.locator('.studio-posts input').all()) await box.check();
  await page.getByRole('button', { name: 'Make the video' }).click();
  await expect(page.getByLabel('Preview of your video')).toBeVisible({ timeout: 15_000 });
}

const wrong = async (page: Page): Promise<string[]> =>
  (await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ target }) => target.join(' ')).join(', ')}`);

test.use({ locale: 'en-GB', timezoneId: 'Europe/Paris' });

test.describe('the open studio', () => {
  test('opens to anyone, and says what it is, whose it is and what its rules are', async ({ page, request }) => {
    const answer = await page.goto(PAGE);
    expect(answer?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1, name: 'Video studio for TikTok' })).toBeVisible();
    await expect(page.getByText('You can only post your own work')).toBeVisible();
    await expect(page.getByText('published by Thierry Marianne')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign in with Bluesky' })).toBeEnabled();
    expect(await wrong(page)).toEqual([]);

    await page.getByRole('button', { name: 'Français' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    for (const name of ['Conditions d’utilisation', 'Mentions légales et données personnelles']) {
      const address = await page.getByRole('link', { name }).getAttribute('href');
      expect((await request.get(address ?? '')).status(), name).toBe(200);
    }
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Studio vidéo pour TikTok' })).toBeVisible();
  });

  test('stands apart from the rest of the site', async ({ page }) => {
    await page.goto(PAGE);
    await expect(page.locator('nav, .rdp-app')).toHaveCount(0);
    await page.goto('/');
    await expect(page.locator('a[href*="/studio"]')).toHaveCount(0);
    for (const path of ['/studio', '/studio/tiktok']) expect((await page.goto(path))?.status(), path).toBe(404);
  });

  test('says what went wrong on the way back from a sign-in, once', async ({ page }) => {
    await page.goto(`${PAGE}?problem=sign-in-expired`);
    await expect(page.getByRole('alert')).toContainText('Signing in took too long');
    expect(new URL(page.url()).search).toBe('');
  });

  test('puts posts in the order their author sets, and asks for six', async ({ context, page, baseURL }) => {
    await enter(context, page, baseURL);
    await expect(page.locator('.studio-posts input')).toHaveCount(3);
    await expect(page.locator('.studio-posts input:checked')).toHaveCount(0);
    for (const box of await page.locator('.studio-posts input').all()) await box.check();
    await expect(page.getByText('Posts still needed: 3.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Make the video' })).toBeDisabled();
    await expect(page.getByLabel(/Include the pictures/)).not.toBeChecked();

    await page.getByRole('button', { name: 'Move up: Mes mots 3' }).click();
    await expect(page.locator('.studio-order li').nth(1)).toContainText('Mes mots 3');
    await expect(page.getByRole('button', { name: 'Move up: Mes mots 3' })).toBeFocused();
    expect(await wrong(page)).toEqual([]);
  });

  test('shows the stories as the cards of the main page, day by day', async ({ context, page, baseURL }) => {
    await enter(context, page, baseURL);
    await page.getByRole('button', { name: 'Add the day before' }).click();
    await page.getByRole('button', { name: 'Stories to comment on (7)' }).click();
    await expect(page.getByText('Your video takes 6 to 10 of your own posts')).toBeVisible();
    await expect(page.locator('.studio-stories')).toHaveCount(2);

    const cards = page.locator('.studio-stories').getByTestId('post-card');
    await expect(page.locator('.studio-stories .studio-pick')).toHaveCount(7);
    await expect(cards).toHaveCount(0);
    for (const fold of await page.locator('.studio-stories .studio-fold').all()) await fold.click();
    await expect(cards).toHaveCount(7);
    await expect(page.locator('.studio-stories .rdp-bsky-post__metrics')).toHaveCount(6);
    await expect(cards.nth(3)).toContainText('Un titre 99');
    await expect(page.getByRole('link', { name: /^Comment on Bluesky/ })).toHaveCount(7);
    const colourOf = (selector: string) => page.locator(selector).first().evaluate((node) => getComputedStyle(node).color);
    expect(await colourOf('.studio-stories .rdp-bsky-post__author')).toBe(await colourOf('.studio-stories .rdp-bsky-post'));
    expect(await wrong(page)).toEqual([]);
  });

  test('picks by its story the post a person wrote about it', async ({ context, page, baseURL }) => {
    await enter(context, page, baseURL);
    await page.getByRole('button', { name: 'Stories to comment on (4)' }).click();
    const boxes = page.locator('.studio-stories input');
    await boxes.nth(1).check();
    await expect(page.locator('.studio-order li')).toHaveText(/Mes mots 2/);
    await page.getByRole('button', { name: 'Your posts (3)' }).click();
    await page.getByLabel('Put in the video: Mes mots 2').uncheck();
    await page.getByRole('button', { name: 'Stories to comment on (4)' }).click();
    await expect(boxes.nth(1)).not.toBeChecked();
  });

  test('gives a card the width it has on the main page', async ({ context, page, baseURL }) => {
    const widthOf = async () => Math.round((await page.getByTestId('post-card').first().boundingBox())?.width ?? 0);
    await page.goto('/');
    await expect(page.getByTestId('post-card').first()).toBeVisible();
    const usual = await widthOf();
    await enter(context, page, baseURL);
    await page.locator('.studio-posts .studio-fold').first().click();
    await expect(page.getByTestId('post-card')).toBeVisible();
    expect(await widthOf()).toBe(usual);
  });

  test('keeps adding days after six posts, up to the ten a video takes', async ({ context, page, baseURL }) => {
    await enter(context, page, baseURL);
    const earlier = page.getByRole('button', { name: 'Add the day before' });
    const boxes = page.locator('.studio-posts input');
    await earlier.click();
    await expect(boxes).toHaveCount(6);
    for (const box of await boxes.all()) await box.check();
    for (const count of [9, 12]) {
      await earlier.click();
      await expect(boxes).toHaveCount(count);
    }
    await expect(page.locator('.studio-posts input:checked')).toHaveCount(6);
    for (const n of [6, 7, 8, 9]) await boxes.nth(n).check();
    await boxes.nth(10).click();
    await expect(boxes.nth(10)).not.toBeChecked();
    await expect(boxes.nth(10)).toBeEnabled();
    await expect(page.getByText('Ten posts are already picked: untick one first.')).toBeVisible();
    await expect(page.getByText('You have picked 10, the most a video takes.')).toBeVisible();

    for (const count of [15, 18, 21]) {
      await earlier.click();
      await expect(boxes).toHaveCount(count);
    }
    await expect(earlier).toHaveAttribute('aria-disabled', 'true');
    await boxes.nth(0).uncheck();
    await expect(page.getByText('A video combines 7 days at most.')).toBeVisible();
    await page.getByLabel('Day', { exact: true }).fill('2026-12-10');
    await expect(boxes).toHaveCount(3);
    await expect(earlier).toHaveAttribute('aria-disabled', 'false');
  });

  test('greys the posts out while it loads, and moves nothing', async ({ context, page, baseURL }) => {
    await page.addInitScript({ content: `
      window.shifts = [];
      new PerformanceObserver((seen) => {
        for (const { value, hadRecentInput, sources } of seen.getEntries()) {
          if (!hadRecentInput) window.shifts.push(value.toFixed(4) + ' ' + sources.map(({ node }) => node?.className || node?.nodeName).join(', '));
        }
      }).observe({ type: 'layout-shift', buffered: true });
    ` });
    await enter(context, page, baseURL, 'slow');
    const boxes = page.locator('.studio-posts input');
    await expect(page.getByText('Loading your posts from Bluesky.')).toBeVisible();
    await expect(boxes).toHaveCount(3);
    await boxes.first().check();

    const room = await page.locator('.studio-state').evaluate((state) => state.clientHeight - (state.firstElementChild?.clientHeight ?? 0));
    expect(room).toBeLessThanOrEqual(22);

    for (const count of [6, 9]) {
      await page.getByRole('button', { name: 'Add the day before' }).click();
      await expect(page.locator('.studio-waiting')).toHaveAttribute('aria-busy', 'true');
      await expect(boxes.first()).toBeDisabled();
      await expect(boxes.first()).toBeChecked();
      await expect(page.getByRole('button', { name: 'Add the day before' })).toBeFocused();
      await expect(boxes).toHaveCount(count);
      await expect(boxes.first()).toBeEnabled();
    }
    await boxes.first().uncheck();
    await page.getByRole('button', { name: 'Stories to comment on (10)' }).click();
    await expect(page.locator('.studio-stories')).toHaveCount(3);
    await page.getByRole('button', { name: 'Add the day before' }).click();
    await expect(page.locator('.studio-stories')).toHaveCount(4);
    await page.getByLabel('News selection').selectOption('us');
    await expect(page.locator('.studio-waiting')).toHaveCount(1);
    await expect(page.locator('.studio-waiting')).toHaveCount(0);
    await page.waitForTimeout(300);
    expect(await page.evaluate<string[]>('window.shifts')).toEqual([]);
  });

  test('takes a story before its post is written, and adds the post once it is', async ({ context, page, baseURL }) => {
    await page.addInitScript({ content: `
      window.moved = 0;
      new PerformanceObserver((seen) => seen.getEntries().forEach((entry) => { if (!entry.hadRecentInput) window.moved += entry.value; })).observe({ type: 'layout-shift', buffered: true });
    ` });
    await enter(context, page, baseURL, 'slow-writes');
    await page.getByRole('button', { name: 'Stories to comment on (4)' }).click();
    const boxes = page.locator('.studio-stories input');
    await expect(boxes).toHaveCount(4);
    for (const box of await boxes.all()) await expect(box).toBeEnabled();

    await boxes.nth(3).check();
    await expect(page.getByText('Comment on it, then “Check again” adds your post.')).toBeVisible();
    await expect(page.locator('.studio-order li')).toHaveCount(0);
    await boxes.nth(3).uncheck();
    await expect(page.locator('.studio-notice')).toHaveCount(0);
    await boxes.nth(3).check();

    await page.getByRole('button', { name: 'Check again' }).click();
    await expect(boxes.nth(0)).toBeDisabled();
    await expect(page.locator('.studio-order li')).toHaveText(/Mes mots tardifs/);
    for (const box of await boxes.all()) await expect(box).toBeEnabled();
    await expect(boxes.nth(3)).toBeChecked();
    await expect(page.getByText('Your post about it is in the video.')).toBeVisible();
    await boxes.nth(3).uncheck();
    await expect(page.locator('.studio-order li')).toHaveCount(0);
    expect(await page.evaluate<number>('window.moved')).toBe(0);
  });

  test('asks again by itself when Bluesky was slow, and keeps the page when it stays away', async ({ context, page, baseURL }) => {
    await enter(context, page, baseURL, 'once');
    const boxes = page.locator('.studio-posts input');
    await expect(boxes).toHaveCount(3);
    await expect(page.getByRole('alert')).toHaveCount(0);

    await enter(context, page, baseURL, 'down');
    await expect(boxes).toHaveCount(3);
    await boxes.first().check();
    await page.getByRole('button', { name: 'Add the day before' }).click();
    await expect(page.getByRole('alert')).toContainText('Bluesky is not answering');
    await expect(boxes).toHaveCount(3);
    await expect(boxes.first()).toBeChecked();
    await page.getByRole('button', { name: 'Add the day before' }).click();
    await expect(boxes).toHaveCount(6);
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('chooses nothing for the person, and posts only what was chosen', async ({ context, page, baseURL }) => {
    await enter(context, page, baseURL, 'connected');
    await makeVideo(page);

    await expect(page.getByText('@camille', { exact: true })).toBeVisible();
    for (const box of await page.locator('form input[type=checkbox], input[name=studio-privacy]').all()) await expect(box).not.toBeChecked();
    await expect(page.getByLabel(/^Duet/)).toBeDisabled();
    await expect(page.getByRole('link', { name: 'Music Usage Confirmation' })).toBeVisible();
    const post = page.getByRole('button', { name: 'Post to TikTok' });
    await expect(post).toBeDisabled();

    await page.getByLabel('Only me').check();
    await page.getByLabel(/promotes a brand/).check();
    await expect(post).toBeDisabled();
    await expect(page.getByLabel(/^Branded content/)).toBeDisabled();
    await page.getByLabel('Everyone').check();
    await page.getByLabel(/^Branded content/).check();
    await expect(page.getByLabel(/^Only me/)).toBeDisabled();
    await expect(page.getByRole('link', { name: 'Branded Content Policy' })).toBeVisible();
    await page.getByLabel(/^Description/).fill('My words #news');
    expect(await wrong(page)).toEqual([]);

    const asked = page.waitForRequest((request) => request.method() === 'POST' && request.url().endsWith('/publications'));
    await post.click();
    expect((await asked).postDataJSON()).toMatchObject({
      description: 'My words #news', privacyLevel: 'PUBLIC_TO_EVERYONE', allowsComments: false, allowsDuets: false, allowsStitches: false,
      commercial: true, ownBrand: false, brandedContent: true, at: null, zone: 'Europe/Paris',
    });
    await expect(page.getByText('TikTok is processing the video')).toBeVisible();
    await expect(page.getByRole('link', { name: 'See it on TikTok' })).toHaveAttribute('href', 'https://www.tiktok.com/@camille/video/75', { timeout: 15_000 });
  });

  test('schedules at an hour of the person’s own clock, and cancels', async ({ context, page, baseURL }) => {
    await enter(context, page, baseURL, 'connected');
    await makeVideo(page);
    await page.getByLabel('Only me').check();
    await page.getByLabel('Later').check();
    await expect(page.getByText('Time zone: Europe/Paris')).toBeVisible();
    const button = page.getByRole('button', { name: 'Schedule the post' });
    await expect(button).toBeDisabled();

    const ahead = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    await page.getByLabel('Date').fill(ahead);
    await page.getByLabel('Time', { exact: true }).fill('18:30');
    await expect(page.getByText(/To @camille, on .* 18:30, visible to: Only me/)).toBeVisible();
    await button.click();

    await expect(page.getByText('Scheduled', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel the post' }).click();
    await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Preview of your video')).toBeVisible();
  });

  test('shows a post whose answer was lost, rather than offer it again', async ({ context, page, baseURL }) => {
    await enter(context, page, baseURL, 'connected-lost');
    await makeVideo(page);
    await page.getByLabel('Only me').check();
    await page.getByRole('button', { name: 'Post to TikTok' }).click();

    await expect(page.getByRole('alert')).toContainText('not answering');
    await expect(page.getByRole('heading', { name: 'Your posts to TikTok' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Post to TikTok' })).toHaveCount(0);
  });

  test('offers to connect again, once, when TikTok no longer knows us', async ({ context, page, baseURL }) => {
    let asked = 0;
    page.on('request', (request) => {
      if (request.url().endsWith('/tiktok/creator')) asked += 1;
    });
    await enter(context, page, baseURL, 'connected-withdrawn');
    await makeVideo(page);

    await expect(page.getByRole('button', { name: 'Sign in with TikTok' })).toBeVisible();
    await page.waitForTimeout(1_000);
    expect(asked).toBe(1);
  });

  test('says when TikTok did not confirm a disconnection', async ({ context, page, baseURL }) => {
    await enter(context, page, baseURL, 'connected');
    await makeVideo(page);
    page.on('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Disconnect TikTok' }).click();

    await expect(page.getByRole('alert')).toContainText('did not confirm');
  });
});
