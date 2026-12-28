import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { appShell, hydrated } from '../support/selectors';

// RGAA 5 transposes WCAG 2.2 and EN 301 549 v4.1.1, and axe can decide maybe
// a third of it: the part that is a fact about the rendered page rather than
// a judgement about its content. It cannot tell whether an alt text is apt,
// whether a heading order makes sense, or whether a process can be finished
// by keyboard — that is what the manual pass is for. What it does catch, it
// catches on every run, which is why it is here and not in a checklist.
//
// Scoped to the tags RGAA 5 actually draws on. wcag22aa is listed explicitly:
// the 2.2 additions (target size, focus appearance, dragging movements) are
// the ones most likely to regress as components move.
const RGAA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// Every route the app serves, not only those the perf suite walks: the
// newsletter pages carry the only forms, and the terms page the longest
// prose, so leaving them out would skip the form and reading-order rules.
const ROUTES = [
  { id: 'home', path: '/' },
  { id: 'sources', path: '/sources' },
  { id: 'accessibility', path: '/accessibilite' },
  { id: 'sitemap', path: '/plan-du-site' },
  { id: 'legal', path: '/mentions-legales' },
  { id: 'terms', path: '/conditions-utilisation' },
  { id: 'contact', path: '/nous-contacter' },
  { id: 'support', path: '/nous-soutenir' },
  { id: 'newsletter', path: '/lettre-quotidienne' },
  { id: 'newsletter-coop-medias', path: '/lettre-quotidienne-coop-medias' },
  { id: 'introuvable', path: '/contenu-introuvable' },
  { id: 'live', path: '/en-direct' },
  { id: 'day', path: '/2026-05-01' },
  { id: 'day-localized', path: '/2026-05-01/actualites-du-vendredi-1-mai-2026' },
  { id: 'source', path: '/source/123/abc' },
  // The year review, three addresses that differ in what they have to render:
  // a closed year with no comparison, an open one with a comparison, and a
  // non-default list. The suite runs each on Desktop Chrome and on a Pixel,
  // which is what checks both of the app's two dispatch blocks.
  { id: 'year-review-2025', path: '/revue-de-l-annee-2025' },
  { id: 'year-review-2026', path: '/revue-de-l-annee-2026' },
  { id: 'year-review-coop-medias', path: '/revue-de-l-annee-2026?liste=coop-medias' },
] as const;

const describeViolations = (violations: Awaited<ReturnType<AxeBuilder['analyze']>>['violations']) =>
  violations
    .map((violation) => {
      const where = violation.nodes
        .map((node) => `      ${node.target.join(' ')}`)
        .join('\n');
      return `  [${violation.impact ?? 'unknown'}] ${violation.id}: ${violation.help}\n${where}`;
    })
    .join('\n');

for (const route of ROUTES) {
  test(`has no automatically detectable accessibility violation: ${route.id}`, async ({ page }) => {
    await page.goto(route.path);
    await expect(appShell(page)).toBeVisible();
    await hydrated(page);
    await page.waitForLoadState('networkidle');

    const { violations } = await new AxeBuilder({ page }).withTags(RGAA_TAGS).analyze();

    expect(
      violations,
      `axe found ${violations.length} violation(s) on ${route.id} (${route.path}):\n${describeViolations(violations)}`,
    ).toEqual([]);
  });
}

test('the skip link is the first thing the keyboard reaches, and it works', async ({ page }) => {
  await page.goto('/');
  await expect(appShell(page)).toBeVisible();
  await hydrated(page);
const SKIPS = [
  { id: 'the site', path: '/' },
  { id: 'the year review', path: '/revue-de-l-annee-2026' },
];

for (const route of SKIPS) {
  test(`the skip link on ${route.id} is the first thing the keyboard reaches, and it works`, async ({
    page,
  }) => {
    await page.goto(route.path);
    await expect(appShell(page)).toBeVisible();

    const skipLink = page.locator('.rdp-app__skip-link');
    const parked = await skipLink.boundingBox();
    expect(parked, `the skip link has no box on ${route.path}`).not.toBeNull();
    expect(
      (parked?.x ?? 0) + (parked?.width ?? 0),
      `the skip link sits on screen before it is focused on ${route.path}`,
    ).toBeLessThanOrEqual(0);

    await page.keyboard.press('Tab');
    await expect(skipLink).toBeFocused();
    // Criterion 12.7 asks for a link that can be seen once it is reached, not
    // merely one that exists: off-screen until focused, on-screen after.
    await expect(skipLink).toBeVisible();
    const reached = await skipLink.boundingBox();
    expect(reached?.x ?? -1, `the skip link stays off screen once focused on ${route.path}`)
      .toBeGreaterThanOrEqual(0);

    await expect(page.locator('#contenu-principal')).toHaveCount(1);
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#contenu-principal$/);
  });
}

test('every interactive element keeps a visible focus indicator', async ({ page }) => {
  await page.goto('/');
  await expect(appShell(page)).toBeVisible();
  await hydrated(page);

  // Walk the first stretch of the tab order and confirm the browser is left
  // something to draw. A component that sets `outline: none` and nothing
  // else fails here even when it passes axe, which does not model focus.
  const bare: string[] = [];
  for (let step = 0; step < 25; step += 1) {
    await page.keyboard.press('Tab');
    const drawn = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const style = getComputedStyle(el);
      const outlined =
        style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
      const ringed = style.boxShadow !== 'none' || style.textDecorationLine !== 'none';
      return {
        tag: el.tagName.toLowerCase(),
        label: (el.className || el.id || el.tagName).toString().slice(0, 60),
        visible: outlined || ringed,
      };
    });
    if (drawn && !drawn.visible) bare.push(`${drawn.tag}.${drawn.label}`);
  }

  expect(bare, `focusable elements with nothing to see them by:\n  ${bare.join('\n  ')}`).toEqual([]);
});

// Criterion 10.x / WCAG 1.4.10: content reflows to a 320px-wide viewport
// without a second scrollbar. Two-dimensional scrolling is the failure this
// catches — a sidebar that keeps its 336px while the viewport shrinks past
// it, most obviously.
// Both run on the app's two shapes: the site around a day, and the year
// review, which carries a drawing and a table the rest of the site has not
// got and is where a 320px line is most easily overrun.
const REFLOWS = [
  { id: 'the site', path: '/' },
  { id: 'the year review', path: '/revue-de-l-annee-2026' },
] as const;

for (const where of REFLOWS) {
test(`reflows to 320px without scrolling sideways: ${where.id}`, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto(where.path);
  await expect(appShell(page)).toBeVisible();
  await hydrated(page);
  await page.waitForLoadState('networkidle');

  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    const offenders: string[] = [];
    // 1px of slack: sub-pixel layout rounds against us otherwise.
    if (doc.scrollWidth > doc.clientWidth + 1) {
      for (const el of Array.from(document.body.querySelectorAll<HTMLElement>('*'))) {
        const box = el.getBoundingClientRect();
        if (box.width > 0 && box.right > doc.clientWidth + 1) {
          offenders.push(
            `${el.tagName.toLowerCase()}.${(el.className || el.id || '').toString().slice(0, 50)} ` +
              `(right ${Math.round(box.right)} > ${doc.clientWidth})`,
          );
        }
      }
    }
    return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, offenders: offenders.slice(0, 10) };
  });

  expect(
    overflow.scrollWidth,
    `the page is ${overflow.scrollWidth}px wide in a ${overflow.clientWidth}px viewport. Widest offenders:\n  ${overflow.offenders.join('\n  ')}`,
  ).toBeLessThanOrEqual(overflow.clientWidth + 1);
});
}

// WCAG 1.4.4: text scales to 200% without loss. 400% at 1280px is the same
// condition as a 320px viewport, so this covers the text-only half: zoom the
// root font size and check nothing is clipped away.
for (const where of REFLOWS) {
test(`survives text scaled to 200% without clipping content away: ${where.id}`, async ({ page }) => {
  await page.goto(where.path);
  await expect(appShell(page)).toBeVisible();
  await hydrated(page);

  const clipped = await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
    const offenders: string[] = [];
    const carriesText = (el: HTMLElement) =>
      Array.from(el.childNodes).some(
        (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim().length > 0,
      );
    for (const el of Array.from(
      document.querySelectorAll<HTMLElement>('p, h1, h2, h3, li, a, button, label, span'),
    )) {
      if (!carriesText(el)) continue;
      const style = getComputedStyle(el);
      // Text hidden on purpose for sighted readers — the 1px box with a clip
      // path, which screen readers still announce — is not text clipped away.
      const hiddenOnPurpose =
        style.clipPath !== 'none' || el.clientHeight <= 1 || el.clientWidth <= 1;
      if (hiddenOnPurpose) continue;
      if (style.overflow === 'hidden' && el.scrollHeight > el.clientHeight + 2 && el.clientHeight > 0) {
        offenders.push(
          `${el.tagName.toLowerCase()}.${(el.className || '').toString().slice(0, 40)} ` +
            `(${el.scrollHeight} clipped to ${el.clientHeight})`,
        );
      }
    }
    document.documentElement.style.fontSize = '';
    return offenders.slice(0, 10);
  });

  expect(clipped, `text clipped by an overflow:hidden box at 200%:\n  ${clipped.join('\n  ')}`).toEqual([]);
});
}

// The sweep above is red on every route in the suite, including the fourteen
// that predate the year review, for three violations that all sit in the
// calendar and the snapshots list the sidebar renders on every page. Those are
// not this feature's to fix and hiding them would be worse than leaving them
// red, so the review's own markup gets a gate of its own: axe scoped to the
// article, which is the part this work is answerable for.
const YEAR_REVIEW_ROUTES = [
  { id: '2025', path: '/revue-de-l-annee-2025' },
  { id: '2026', path: '/revue-de-l-annee-2026' },
  { id: 'medias-societaires-coop-medias', path: '/revue-de-l-annee-2026?liste=coop-medias' },
] as const;

for (const route of YEAR_REVIEW_ROUTES) {
  test(`the year review's own markup has no violation: ${route.id}`, async ({ page }) => {
    await page.goto(route.path);
    await expect(page.locator('main.rdp-presses')).toBeVisible();
    await page.waitForLoadState('networkidle');

    const { violations } = await new AxeBuilder({ page })
      .include('main.rdp-presses')
      .withTags(RGAA_TAGS)
      .analyze();

    expect(
      violations,
      `axe found ${violations.length} violation(s) in the year review on ${route.path}:\n${describeViolations(violations)}`,
    ).toEqual([]);
  });

  test(`the year review states its numbers as a table: ${route.id}`, async ({ page }) => {
    await page.goto(route.path);
    const review = page.locator('main.rdp-presses');
    await expect(review).toBeVisible();

    // The drawings are decoration; the table is the data. Every drawing is
    // hidden from assistive technology, and what it draws is stated in a
    // table whose rows are named — the keywords, one row each.
    const drawings = review.locator('svg');
    await expect(drawings.first()).toBeAttached();
    const drawn = await drawings.count();
    const hidden = await review.locator('svg[aria-hidden="true"]').count();
    expect(hidden, `${drawn - hidden} of ${drawn} drawings are not hidden from a screen reader`).toBe(
      drawn,
    );

    await expect(review.locator('table')).not.toHaveCount(0);
    await expect(review.locator('table th[scope="row"]').first()).toBeAttached();

    // Exactly one first-level heading, which is what the duplicated dispatch
    // broke once already.
    await expect(page.locator('h1')).toHaveCount(1);
  });
}

// A year the collection never covered is not an address with nothing in it —
// it is not an address. Serving 200 with an empty panel tells a reader the
// page is broken and tells a crawler to index an empty document under it.
const UNKNOWN_YEAR_ROUTES = [
  { id: 'year-not-collected', path: '/revue-de-l-annee-2027' },
  { id: 'year-not-a-number', path: '/revue-de-l-annee-abcd' },
];

for (const route of UNKNOWN_YEAR_ROUTES) {
  test(`an unknown year is not found rather than blank: ${route.id}`, async ({ page }) => {
    const response = await page.goto(route.path);
    expect(response?.status(), `${route.path} must not answer 200`).toBe(404);

    // The site's own shell, not Nuxt's error screen, and no empty review.
    await expect(appShell(page)).toBeVisible();
    await expect(page.locator('.rdp-year-review')).toHaveCount(0);
    await expect(page).toHaveTitle(/introuvable/i);
  });
}

// Six addresses the sitemap advertises as distinct. Without their own title
// and canonical they share the site-wide ones, so a tab, a bookmark, a shared
// link and a search result never name the year or the list — which is the
// failure the per-variant title text was written to prevent.
// The French media are what the site shows without ?liste=, so their title
// names no list — the same rule the dated addresses follow. Only a
// non-default list has a label to state.
const YEAR_REVIEW_HEADS = [
  { path: '/revue-de-l-annee-2026', year: '2026', list: undefined, canonical: 'revue-de-l-annee-2026' },
  {
    path: '/revue-de-l-annee-2026?liste=coop-medias',
    year: '2026',
    list: 'Coop-médias',
    canonical: 'revue-de-l-annee-2026\\?liste=coop-medias',
  },
  { path: '/revue-de-l-annee-2025', year: '2025', list: undefined, canonical: 'revue-de-l-annee-2025' },
];

for (const entry of YEAR_REVIEW_HEADS) {
  test(`the year review names itself in its head: ${entry.path}`, async ({ page }) => {
    await page.goto(entry.path);
    await expect(page).toHaveTitle(new RegExp(entry.year));
    if (entry.list) await expect(page).toHaveTitle(new RegExp(entry.list));

    // The canonical carries the list, so the three lists are not three
    // addresses claiming to be one.
    const canonical = page.locator('link[rel="canonical"]');
    await expect(canonical).toHaveCount(1);
    await expect(canonical).toHaveAttribute('href', new RegExp(entry.canonical));

    // The Markdown variant is advertised, as it is on every dated page.
    await expect(
      page.locator('link[rel="alternate"][type="text/markdown"]'),
    ).toHaveAttribute('href', /revue-de-l-annee-\d{4}\.md/);
  });
}
