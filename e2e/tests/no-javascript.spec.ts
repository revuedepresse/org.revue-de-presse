import { test, expect } from '@playwright/test';

// Criterion 7.2 accepts a page that, without JavaScript, gives access to
// similar content. The ranked publications are server-rendered — they are in
// the HTML whether or not a script runs — but a fallback rule used to blank
// the page so only a warning showed, which gave access to none of it.
//
// These run with JavaScript switched off in the browser, which is the only
// way to see what that reader sees.

test.use({ javaScriptEnabled: false });

const OTHER_LIST = 'medias-societaires-coop-medias';

const CONTENT_ROUTES = [
  '/',
  '/en-direct',
  '/2026-05-01',
  '/2026-05-01/actualites-du-vendredi-1-mai-2026',
  '/sources',
  '/nous-soutenir',
  '/accessibilite',
  '/plan-du-site',
  '/revue-de-l-annee-2026',
] as const;

function visibleCounts(page: import('@playwright/test').Page) {
  return page.evaluate(() => {
    const shown = (el: Element) => {
      const cs = getComputedStyle(el);
      return cs.display !== 'none' && cs.visibility !== 'hidden' && el.getBoundingClientRect().height > 0;
    };
    return {
      links: [...document.querySelectorAll('a[href]')].filter(shown).length,
      text: document.body.innerText.replace(/\s+/g, ' ').trim().length,
      headings: [...document.querySelectorAll('h1,h2')].filter(shown).length,
    };
  });
}

for (const route of CONTENT_ROUTES) {
  test(`serves its content without JavaScript: ${route}`, async ({ page }) => {
    await page.goto(route, { waitUntil: 'domcontentloaded' });
    const seen = await visibleCounts(page);

    expect(seen.text, `${route} shows almost no text without JavaScript`).toBeGreaterThan(400);
    expect(seen.links, `${route} shows no links without JavaScript`).toBeGreaterThan(5);
    expect(seen.headings, `${route} shows no heading without JavaScript`).toBeGreaterThan(0);
  });
}

test('the day page still lists its ranked publications', async ({ page }) => {
  await page.goto('/2026-05-01/actualites-du-vendredi-1-mai-2026', { waitUntil: 'domcontentloaded' });

  const posts = page.locator('[class*="bsky-post__body"]');
  await expect(posts.first()).toBeVisible();
  expect(await posts.count()).toBeGreaterThan(0);
});

test('the day archive stays reachable', async ({ page, isMobile }) => {
  // The desktop layout server-renders the calendar, whose days are links. The
  // mobile layout puts it behind a sheet a script opens, so there the way in
  // is the site map, which lists the recent editions as plain links.
  if (isMobile) {
    await page.goto('/plan-du-site', { waitUntil: 'domcontentloaded' });
    const days = page.locator('.rdp-sitemap-page__days a[href^="/2"]');
    expect(await days.count(), 'the site map lists no editions').toBeGreaterThan(6);
    return;
  }

  const days = page.locator('a.rdp-date-grid__link');
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  expect(await days.count(), 'no day links on the home page without JavaScript').toBeGreaterThan(0);

  // The home page's month may have just begun; a past one has all its days.
  await page.goto('/2026-05-01/actualites-du-vendredi-1-mai-2026', { waitUntil: 'domcontentloaded' });
  expect(await days.count(), 'no day links without JavaScript').toBeGreaterThan(10);
});

test('the site map lists the recent editions on every layout', async ({ page }) => {
  await page.goto('/plan-du-site', { waitUntil: 'domcontentloaded' });

  const days = page.locator('.rdp-sitemap-page__days a[href^="/2"]');
  expect(await days.count()).toBeGreaterThan(6);
  await expect(days.first()).toBeVisible();
});

test('the notice warns without covering what it warns about', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const notice = page.locator('.rdp-noscript-banner');
  await expect(notice).toBeVisible();
  // It precedes the content rather than sitting over it.
  const fixed = await notice.evaluate((el) => getComputedStyle(el).position);
  expect(fixed).not.toBe('fixed');
});

test('a legal document carries no notice at all', async ({ page }) => {
  await page.goto('/mentions-legales', { waitUntil: 'domcontentloaded' });

  await expect(page.locator('.rdp-noscript-banner')).toHaveCount(0);
  const seen = await visibleCounts(page);
  expect(seen.text).toBeGreaterThan(1000);
});

test('switching list is a link, so it works without JavaScript', async ({ page, isMobile }) => {
  // On a phone the switcher sits in a sheet a script opens, so there the way
  // to another list is the site map, which lists them in clear.
  if (isMobile) {
    await page.goto('/plan-du-site', { waitUntil: 'domcontentloaded' });
    const links = page.locator(`.rdp-sitemap-page__days a[href*="/${OTHER_LIST}"]`);
    expect(await links.count(), 'the site map offers no other list').toBeGreaterThan(0);
    await expect(links.first()).toBeVisible();
    return;
  }

  await page.goto('/2026-05-01', { waitUntil: 'domcontentloaded' });

  const items = page.locator('.rdp-snapshots-list__item');
  expect(await items.count(), 'no list items rendered').toBeGreaterThan(1);

  // Every item is an anchor with an address, not a button that needs a script.
  const hrefs = await items.evaluateAll((els) =>
    els.map((el) => ({ tag: el.tagName.toLowerCase(), href: el.getAttribute('href') }))
  );
  for (const { tag, href } of hrefs) {
    expect(tag, 'a list item is not a link').toBe('a');
    expect(href, 'a list item has no address').toBeTruthy();
    expect(href, 'a list item still names its reading by query').not.toMatch(
      /[?&](liste|classement)=/,
    );
  }
  expect(hrefs.some(({ href }) => (href ?? '').endsWith(`/${OTHER_LIST}`))).toBe(true);
});

test('following that link actually changes the list, with no script running', async ({
  page,
  isMobile,
}) => {
  await page.goto(isMobile ? '/plan-du-site' : '/2026-05-01', { waitUntil: 'domcontentloaded' });

  const other = page
    .locator(
      isMobile
        ? `.rdp-sitemap-page__days a[href*="/${OTHER_LIST}"]`
        : `.rdp-snapshots-list__item[href$="/${OTHER_LIST}"]`
    )
    .first();
  const href = await other.getAttribute('href');
  await other.click();
  await page.waitForLoadState('domcontentloaded');

  expect(page.url()).toContain(`/${OTHER_LIST}`);
  expect(page.url()).not.toMatch(/[?&](liste|classement)=/);
  expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(href);
  await expect(page.locator('[class*="bsky-post__body"]').first()).toBeVisible();
  expect(await page.locator('[class*="bsky-post__body"]').count()).toBeGreaterThan(0);
});

test('subscribing to the letter is a plain form post', async ({ page }) => {
  await page.goto('/lettre-quotidienne', { waitUntil: 'domcontentloaded' });

  const form = page.locator('form.rdp-newsletter-page__form');
  await expect(form).toHaveAttribute('method', /post/i);
  const action = await form.getAttribute('action');
  expect(action, 'the form has nowhere to post to without a script').toBeTruthy();

  // The field the server needs is named and reachable without a script.
  await expect(page.locator('form.rdp-newsletter-page__form input[type="email"]')).toHaveAttribute(
    'name',
    /.+/
  );
  await expect(page.locator('form.rdp-newsletter-page__form button[type="submit"]')).toBeVisible();
});

// What the review gives a reader with no script is one week of quotes, both
// presses side by side, with every quote linking to the message it reproduces
// — the comparison the page is for. Moving between weeks, and the two other
// readings, need a script; the statement says so rather than implying more.
test('the year review shows a week of both presses without JavaScript', async ({ page }) => {
  await page.goto('/revue-de-l-annee-2026', { waitUntil: 'domcontentloaded' });

  const quotes = page.locator('.rdp-presses__week [data-testid="post-card"] .rdp-bsky-post__body');
  expect(await quotes.count(), 'no quote is served without JavaScript').toBeGreaterThan(3);

  const sides = page.locator('.rdp-presses__side-label');
  expect(await sides.count(), 'the two presses are not both served').toBeGreaterThanOrEqual(2);

  const sourced = page.locator('.rdp-presses__week .rdp-bsky-post__bluesky[href]');
  expect(await sourced.count(), 'the quotes lead nowhere').toBeGreaterThan(3);
});
