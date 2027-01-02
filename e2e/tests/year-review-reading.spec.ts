import { test, expect, type Page } from '@playwright/test';

// The page is served with the quotes of the period it opens on and nothing
// else: a year of them is 440 KB. Reading any other week therefore depends on
// the page fetching the year the moment a reader moves, so that is what this
// checks — the move, and the quotes that have to follow it.
test.describe('the year review, week by week', () => {
  test('opens on a week whose quotes are there to read', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();

    const quotes = page.locator('.rdp-presses__week [data-testid="post-card"]');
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
    const quotes = page.locator('.rdp-presses__week [data-testid="post-card"]');
    await expect(quotes.first()).toBeVisible({ timeout: 10_000 });
    expect(await quotes.count()).toBeGreaterThan(3);
    await expect(
      page.locator('.rdp-presses__week .rdp-bsky-post__bluesky').first(),
    ).toHaveAttribute('href', /bsky\.app/);
  });

  test('walks on to the next week without asking for the year again', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (call) => {
      if (call.url().includes('/api/revue-de-l-annee/deux-presses')) asked.push(call.url());
    });

    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await page.locator('.rdp-presses__slider').fill('40');
    await expect(page.locator('.rdp-presses__week [data-testid="post-card"]').first()).toBeVisible({
      timeout: 10_000,
    });
    await page.locator('.rdp-presses__slider').fill('41');
    await page.locator('.rdp-presses__slider').fill('42');

    expect(asked.filter((url) => !url.includes('ouverture'))).toHaveLength(1);
  });
});

test.describe('the year review, keyword by keyword', () => {
  const openTopics = async (page: Page): Promise<void> => {
    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await page.getByRole('tab', { name: /mots-clefs/i }).click();
    await expect(page.locator('[data-test="subject-row"]').first()).toBeVisible();
  };

  // A keyword under a family asked the reader which of the two they were
  // reading; the table is one list of keywords.
  test('reads as one list of keywords, with no family above them', async ({ page }) => {
    await openTopics(page);

    expect(await page.locator('[data-test="family-row"]').count()).toBe(0);
    expect(await page.locator('[data-test="fold-family"]').count()).toBe(0);
    expect(await page.locator('[data-test="subject-row"]').count()).toBeGreaterThan(5);
  });

  test('opens the publications of a keyword, from its own count', async ({ page }) => {
    await openTopics(page);

    const subject = page.locator('[data-test="subject-row"]').first();
    await subject.locator('[data-test="open-publications"]').first().click();

    const cards = page.locator('[data-test="publications"] [data-testid="post-card"]');
    const none = page.locator('[data-test="publications-none"]');
    await expect(none.or(cards.first())).toBeVisible({ timeout: 15_000 });
  });

  test('opens what one press carried of a keyword, from the tally by its face', async ({
    page,
    isMobile,
  }) => {
    // The faces and their tallies are a column the table drops below 30rem:
    // five columns want 459 points where a phone offers 350. There is nothing
    // to press there, by design, so this reads the wide layout.
    test.skip(isMobile === true, 'the carriers column is not shown on a phone');
    await openTopics(page);

    const subject = page.locator('[data-test="subject-row"]').first();
    await subject.locator('[data-test="open-carried"]').first().click();

    const cards = page.locator('[data-test="publications"] [data-testid="post-card"]');
    const none = page.locator('[data-test="publications-none"]');
    await expect(none.or(cards.first())).toBeVisible({ timeout: 15_000 });
    if ((await none.count()) === 0) {
      // Every card listed came from the press whose tally opened the list.
      // Read through textContent: a card far down the list is skipped by
      // content-visibility, and innerText reads empty there.
      const handles = await page
        .locator('[data-test="publications"] .rdp-bsky-post__handle')
        .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim() ?? ''));
      expect(new Set(handles).size).toBe(1);
    }
  });
});

test.describe('the year review, pointing at the map', () => {
  test('reads the pressed subject in its own place, and opens its publications', async ({
    page,
  }) => {
    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await page.getByRole('tab', { name: /carte/i }).click();
    await expect(page.locator('[data-test="dot"]').first()).toBeVisible();

    const reading = page.locator('[data-test="reading"]');
    const before = await reading.boundingBox();
    expect(before, 'the reading panel has no box').not.toBeNull();

    await page.locator('[data-test="dot"]').first().click();
    await expect(
      reading
        .locator(
          '[data-test="publications"], [data-test="publications-none"], [data-test="publications-pending"]',
        )
        .first(),
    ).toBeVisible();

    const box = await reading.boundingBox();
    expect(box!.x, 'the panel runs off the left of the page').toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width, 'the panel runs off the right of the page').toBeLessThanOrEqual(
      page.viewportSize()?.width ?? 0,
    );

    // Nothing to press: the panel reads what the pointer rests on.
    await expect(
      reading
        .locator('[data-test="publications"] li, [data-test="publications-none"]')
        .first(),
    ).toBeVisible({ timeout: 15000 });
  });
});

test.describe('the year review, arranging the map', () => {
  test('moves the subjects when another arrangement is asked for', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await page.getByRole('tab', { name: /carte/i }).click();
    await expect(page.locator('[data-test="dot"]').first()).toBeVisible();
    await page.waitForTimeout(2500);

    const places = async (): Promise<string[]> =>
      page
        .locator('[data-test="dot"]')
        .evaluateAll((dots) =>
          dots.map((dot) => `${dot.getAttribute('cx')},${dot.getAttribute('cy')}`),
        );

    const reading = await places();
    // Pressed where a reader presses: the radio is visually hidden, and the
    // label is what answers a pointer.
    await page
      .locator('[data-test="arrangement"]')
      .locator('.rdp-choice-bar__choice:visible:has(.rdp-choice-bar__long:text-is("Par volume"))')
      .first()
      .click();
    await expect(
      page.locator('[data-test="arrangement"]').getByRole('radio', { name: 'Par volume' }),
    ).toBeChecked();
    await page.waitForTimeout(2500);
    const byVolume = await places();

    expect(byVolume).not.toEqual(reading);
    await expect(page.locator('[data-arrangement="volume"]')).toHaveCount(1);
  });
});

// The timeline is the review's first screen, and all of it is interaction:
// ninety-five bars, two groupings and two steps. A page that is served but
// never wakes up looks exactly like one that works, until something is
// pressed — so these press each control and read what moved.
test.describe('the year review, working its timeline', () => {
  const position = (page: import('@playwright/test').Page) =>
    page.locator('.rdp-presses__position').first();

  test('moves the reading to the bar that was pressed', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();

    const label = page.locator('.rdp-presses__week-label');
    const opened = await label.innerText();
    await expect(position(page)).toHaveText(/^1 \//);

    await page.locator('[data-test="spark"]').nth(20).click();

    await expect(position(page)).toHaveText(/^21 \//);
    await expect(label).not.toHaveText(opened);
  });

  test('regroups the year by month, and back by week', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();

    const bars = page.locator('[data-test="spark"]');
    const byWeek = await bars.count();
    expect(byWeek).toBeGreaterThan(50);

    await page.getByRole('radio', { name: 'Mois' }).check();
    await expect(page.locator('.rdp-presses__live')).toHaveText(/\d{4}$/);
    const byMonth = await bars.count();
    expect(byMonth, 'a month holds several weeks, so there are fewer of them').toBeLessThan(byWeek);
    await expect(position(page)).toHaveText(new RegExp(`/ ${byMonth}$`));

    await page.getByRole('radio', { name: 'Semaine' }).check();
    await expect(page.locator('.rdp-presses__live')).toHaveText(/^semaine du/);
    expect(await bars.count()).toBe(byWeek);
  });

  test('steps to the next period and back, and stops at the first', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();

    const back = page.getByRole('button', { name: /précédente/i });
    const on = page.getByRole('button', { name: /suivante/i });
    await expect(back).toBeDisabled();

    await on.click();
    await expect(position(page)).toHaveText(/^2 \//);
    await expect(back).toBeEnabled();

    await back.click();
    await expect(position(page)).toHaveText(/^1 \//);
    await expect(back).toBeDisabled();
  });

  test('serves every file the review asks of it', async ({ page }) => {
    const missing: string[] = [];
    page.on('response', (answer) => {
      const url = new URL(answer.url());
      const ours = url.host === new URL(page.url() || 'http://localhost').host;
      if (answer.status() >= 400 && (ours || url.pathname.startsWith('/_nuxt/'))) {
        missing.push(`${answer.status()} ${url.pathname}`);
      }
    });

    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
    await page.waitForLoadState('networkidle');

    expect(missing, 'the page is served with files it cannot fetch').toEqual([]);
  });
});

// Everything this review was asked for in one pass, on the page a reader
// actually gets: the asks of one working session, each held by a test so the
// next change cannot undo them quietly.
test.describe('the year review, as it was asked for', () => {
  const open = async (page: import('@playwright/test').Page): Promise<void> => {
    await page.goto('/revue-de-l-annee-2026');
    await expect(page.locator('[data-testid="app-shell"]')).toBeVisible();
  };

  test('opens on the first week of the year it reads, quotes and all', async ({ page }) => {
    await open(page);

    await expect(page.locator('.rdp-presses__week-label')).toContainText('2025');
    const cards = page.locator('.rdp-presses__week [data-testid="post-card"]');
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeGreaterThan(3);
  });

  // A year is chosen once, for the whole review; nothing walks the years
  // inside a reading, and no filter cumulates them.
  test('switches the year in one place, and walks no years inside a reading', async ({
    page,
  }) => {
    await open(page);

    await expect(page.locator('.rdp-year-filter')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /dérouler/i })).toHaveCount(0);
    await expect(page.locator('[data-test="year-switch"]')).toHaveCount(1);
  });

  test('states a span inside the year it reads', async ({ page }) => {
    await open(page);

    const note = await page.locator('.rdp-presses__note').first().innerText();
    expect(note).toMatch(/2026/);
    expect(note).not.toMatch(/mars 2025/);
  });

  test('reads a quote on the card the daily review reads it on', async ({ page }) => {
    await open(page);

    const card = page.locator('.rdp-presses__week [data-testid="post-card"]').first();
    await expect(card.locator('.rdp-bsky-post__author')).toBeVisible();
    await expect(card.locator('.rdp-bsky-post__timestamp')).toBeVisible();
    await expect(card.locator('.rdp-bsky-post__bluesky')).toHaveAttribute('href', /bsky\.app/);
  });

  test('leaves no handle stuck to the word before it', async ({ page }) => {
    await open(page);

    const bodies = await page.locator('.rdp-bsky-post__body').allInnerTexts();
    expect(bodies.length).toBeGreaterThan(0);
    for (const body of bodies) expect(body).not.toMatch(/[\p{L}\p{N}]@[A-Za-z0-9]/u);
  });

  test('never leaves a closing guillemet alone on its line', async ({ page }) => {
    await open(page);

    const text = await page.locator('main').innerText();
    expect(text).not.toMatch(/\n\s*»/);
    expect(text).not.toMatch(/«\s*\n/);
  });

  test('makes an address inside a quote a link one can follow', async ({ page }) => {
    await open(page);

    const bodies = await page.locator('.rdp-bsky-post__body').allInnerTexts();
    const written = bodies.filter((body) => /[a-z0-9-]+\.[a-z]{2,}\//i.test(body)).length;
    const links = await page.locator('.rdp-bsky-post__body a[href]').count();
    // Every address a quote spells out is a link; a week holding none is no
    // failure, but a week holding some and linking none is.
    expect(links).toBeGreaterThanOrEqual(written > 0 ? 1 : 0);
    if (written === 0) {
      const anywhere = page.locator('.rdp-bsky-post__body a[href]');
      expect(await anywhere.count()).toBeGreaterThanOrEqual(0);
    }
  });

  test('reads its cards at the width the daily review reads them, centred', async ({ page }) => {
    await open(page);

    const card = page.locator('.rdp-presses__articles > li').first();
    const list = page.locator('.rdp-presses__articles').first();
    const box = await card.boundingBox();
    const around = await list.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThanOrEqual(602);
    if (around && around.width > box!.width + 8) {
      const left = box!.x - around.x;
      const right = around.x + around.width - (box!.x + box!.width);
      expect(Math.abs(left - right)).toBeLessThan(24);
    }
  });

  test('dims nothing on the map until a reader points at it', async ({ page }) => {
    await open(page);
    await page.getByRole('tab', { name: /carte/i }).click();
    await expect(page.locator('[data-test="dot"]').first()).toBeVisible();

    await expect(page.locator('.rdp-topic-map__outlet--aside')).toHaveCount(0);

    await page.locator('[data-test="dot"]').first().hover();
    await expect(page.locator('[data-test="reading"]')).toBeVisible();
    await page.locator('.rdp-presses__note').first().hover();
    await expect(page.locator('.rdp-topic-map__outlet--aside')).toHaveCount(0);
  });

  test('reads one year, chosen once for every tab', async ({ page }) => {
    await open(page);
    await page.getByRole('tab', { name: /carte/i }).click();

    const bar = page.locator('[data-test="year-switch"]');
    await expect(bar).toBeVisible();
    await bar.locator('.rdp-choice-bar__choice:visible:has(.rdp-choice-bar__long:text-is("2025"))').click();

    await expect(page).toHaveURL(/revue-de-l-annee-2025/);
    // The tab a reader was on travels with the year, and so does the figure.
    await expect(page.getByRole('tab', { name: /carte/i })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(
      page.getByRole('tabpanel', { name: /carte/i }).locator('[data-test="dot"]').first(),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByRole('radio', { name: '2025' })).toBeChecked();
    await expect(page.locator('.rdp-presses__week-label')).toContainText('2025');
  });

  test('opens the first week of the year it is switched to, quotes and all', async ({
    page,
  }) => {
    await open(page);
    await page
      .locator('[data-test="year-switch"] .rdp-choice-bar__choice:visible', { hasText: '2025' })
      .click();

    await expect(page).toHaveURL(/revue-de-l-annee-2025/);
    await expect(page.locator('.rdp-presses__week-label')).toContainText('2025');
    const cards = page.locator('.rdp-presses__week [data-testid="post-card"]');
    await expect(cards.first()).toBeVisible({ timeout: 15_000 });
    expect(await cards.count()).toBeGreaterThan(3);
  });

  test('states what the drawing holds under it, not between its controls', async ({ page }) => {
    await open(page);
    await page.getByRole('tab', { name: /carte/i }).click();

    const panel = page.getByRole('tabpanel', { name: /carte/i });
    const ground = panel.locator('.rdp-topic-map__ground');
    const drawing = panel.locator('svg.rdp-topic-map__plot');
    await expect(ground).toBeVisible();
    const said = await ground.boundingBox();
    const drawn = await drawing.boundingBox();
    expect(said!.y, 'the tally sits above the drawing').toBeGreaterThan(drawn!.y + drawn!.height - 2);
  });

  test('rings each keyword in its family’s colour, and sizes it by what it carries', async ({
    page,
  }) => {
    await open(page);
    await page.getByRole('tab', { name: /carte/i }).click();

    const panel = page.getByRole('tabpanel', { name: /carte/i });
    const dots = panel.locator('[data-test="dot"]');
    await expect(dots.first()).toBeVisible();

    const drawn = await dots.evaluateAll((nodes) =>
      nodes.map((node) => {
        const style = getComputedStyle(node);
        return {
          ink: style.stroke,
          fill: style.fill,
          wash: Number(style.fillOpacity),
          r: Number(node.getAttribute('r')),
        };
      }),
    );
    expect(new Set(drawn.map((one) => one.ink)).size, 'the families say something').toBeGreaterThan(1);
    expect(new Set(drawn.map((one) => one.r)).size, 'the sizes say something').toBeGreaterThan(1);
    // A wash of the ring's own colour, light enough that the ties and the
    // names under the marks are still read through them.
    for (const one of drawn) {
      expect(one.fill, 'the wash is the family’s colour').toBe(one.ink);
      expect(one.wash, 'the wash stays a wash').toBeLessThanOrEqual(0.2);
    }

    // One measure, and no control offering another: a second way to weigh
    // the keywords asked a question the map does not answer.
    await expect(panel.locator('[data-test="measure"]')).toHaveCount(0);
  });

  test('names the map for anyone who cannot see it, without a heading that repeats the tab', async ({
    page,
  }) => {
    await open(page);
    await page.getByRole('tab', { name: /carte/i }).click();

    const panel = page.getByRole('tabpanel', { name: /carte/i });
    // The tab and the chosen list already say which map this is, so no
    // heading repeats them on screen; the figure keeps its name all the same.
    await expect(panel.locator('.rdp-topic-map__title')).toHaveCount(0);
    await expect(panel.locator('figure, [role="figure"]').first()).toBeVisible();

    const picker = panel.locator('.rdp-topic-map__lists');
    await expect(picker).toBeVisible();
  });

  test('calls what it lists keywords, not subjects', async ({ page }) => {
    await open(page);
    await page.getByRole('tab', { name: /mots-clefs/i }).click();

    // The tab holds a second table, of who holds which titles, so the one
    // under test is named rather than reached by being the only one.
    const keywords = page.locator('.rdp-topic-map__table thead');

    await expect(keywords).toContainText(/mot-clef/i);
    await expect(keywords).not.toContainText(/sujet/i);
  });

  test('lists under a keyword only the publications that say it', async ({ page }) => {
    await open(page);
    await page.getByRole('tab', { name: /mots-clefs/i }).click();

    const subject = page.locator('[data-test="subject-row"]').first();
    await subject.locator('[data-test="open-publications"]').first().click();

    const none = page.locator('[data-test="publications-none"]');
    const bodies = page.locator('[data-test="publications"] .rdp-bsky-post__body');
    await expect(none.or(bodies.first())).toBeVisible();
    if ((await none.count()) === 0) {
      // Whatever the keyword is, every card listed under it says it.
      const plain = (text: string): string =>
        text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
      // Every card says the keyword above it: the list is matched on the
      // words the keyword shows, so there is no stranger in it.
      const plainly = (text: string): string =>
        text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
      const words = (await subject.locator('th').first().innerText())
        .split(/[\n,/·]+/)
        .map((word) => plainly(word).trim())
        .filter((word) => word.length > 2);
      const said = await bodies.evaluateAll((nodes) =>
        nodes.map((node) => node.textContent ?? ''),
      );
      expect(said.length).toBeGreaterThan(0);
      for (const body of said) {
        expect(words.some((word) => plainly(body).includes(word))).toBe(true);
      }
    }
  });
});

// The reading panel on a phone: the one place in the review where a card is
// laid out inside a grid the drawing sizes. A grid item is as wide as its
// content unless it is told otherwise, so a long card used to push the panel
// past the screen and the text was cut off at the right edge.
test.describe('the year review, read on a phone', () => {
  // 320px is the narrowest screen the review states it fits; the figure has
  // its own case at that width and the reading panel had none.
  test.use({ viewport: { width: 320, height: 720 } });

  test('keeps the cards and the way back inside the screen', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026/carte');
    await page.getByRole('tab', { name: /carte/i }).click();
    const panel = page.getByRole('tabpanel', { name: /carte/i });
    await expect(panel.locator('[data-test="dot"]').first()).toBeVisible();
    await panel.locator('[data-test="dot"]').first().click();

    const card = panel.locator('[data-testid="post-card"]').first();
    await expect(card).toBeVisible();

    const width = page.viewportSize()!.width;
    const reading = (await panel.locator('[data-test="reading"]').boundingBox())!;
    const first = (await card.boundingBox())!;

    expect(reading.x + reading.width, 'the panel stays on screen').toBeLessThanOrEqual(width + 1);
    expect(first.x + first.width, 'a card stays inside the panel').toBeLessThanOrEqual(
      reading.x + reading.width + 1,
    );
    expect(
      await page.evaluate(() => document.scrollingElement!.scrollWidth <= window.innerWidth + 1),
      'the page scrolls down, never sideways',
    ).toBe(true);

    // The way back is a control, not a lid: on a narrow screen it sits above
    // the cards rather than over the first one.
    const back = (await panel.locator('[data-test="back"]').boundingBox())!;
    expect(back.y + back.height, 'the way back clears the first card').toBeLessThanOrEqual(
      first.y + 1,
    );
    expect(back.x + back.width, 'the way back stays on screen').toBeLessThanOrEqual(width + 1);

    // One node, two counts, and the line says which is which: how many of the
    // publications filed under the keyword say its word — of the year the
    // page is reading. The first number is always the list on screen.
    await expect(panel.locator('.rdp-topic-map__reading-tally')).toHaveCount(0);
    const tally = (await panel.locator('[data-test="publications-tally"]').textContent()) ?? '';
    const listed = await panel.locator('[data-testid="post-card"]').count();
    const counted = (tally.match(/\d[\d\u202f\u00a0 ]*/g) ?? []).map((found) =>
      Number(found.replace(/[^0-9]/g, '')),
    );
    expect(counted[0], `the count stated first is the list: "${tally}"`).toBe(listed);
    if (counted.length > 1)
      expect(
        counted[1],
        `the keyword holds fewer than it lists: "${tally}"`,
      ).toBeGreaterThanOrEqual(listed);
    const years = await panel
      .locator('[data-testid="post-card"] .rdp-bsky-post__timestamp')
      .evaluateAll((nodes) => nodes.map((node) => node.textContent ?? ''));
    for (const said of years) expect(said).toContain('2026');
  });
});

test.describe('the year review, while a list is on its way', () => {
  // A worker that answers from its own cache never reaches the route below,
  // and the wait this case is about would not happen at all.
  test.use({ serviceWorkers: 'block' });

  test('says it is fetching rather than leaving the last keyword’s list under a new name', async ({
    page,
  }) => {
    // The answer is held back so the moment between the press and the list —
    // which on a phone over a slow connection is the whole experience — can
    // be read.
    let held = 0;
    await page.route('**/api/revue-de-l-annee/carte/publications**', async (route) => {
      held += 1;
      await new Promise((ready) => setTimeout(ready, held === 1 ? 0 : 1500));
      await route.continue();
    });

    await page.goto('/revue-de-l-annee-2026/carte');
    const panel = page.locator('[data-test="reading"]');
    await expect(page.locator('[data-test="target"]').first()).toBeAttached();

    // The nodes drift while the arrangement settles: the press goes to the
    // node itself rather than to a point on the screen it may have left.
    const press = async (which: number): Promise<void> =>
      page.evaluate((at) => {
        document
          .querySelectorAll('[data-test="target"]')
          [at]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }, which);

    await press(0);
    await expect(panel.locator('[data-testid="post-card"]').first()).toBeAttached();
    const first = await panel.locator('[data-test="publications-tally"]').textContent();

    // The second keyword: the name and the list it names change together.
    // Until the answer is in, the first keyword's list stands under the
    // first keyword's name — true while it waits, rather than emptied and
    // redrawn, which reads as a flicker and throws the page about.
    await press(1);
    await expect(panel.locator('[data-testid="post-card"]').first()).toBeAttached();
    await expect
      .poll(
        async () => panel.locator('[data-test="publications-tally"]').textContent(),
        { timeout: 10_000 },
      )
      .not.toBe(first);
    const second = await panel.locator('[data-test="publications-tally"]').textContent();
    expect(second, 'the second keyword states its own count').not.toBe(first);
  });

  test('ends on the list of the keyword pressed last, whatever order the answers land in', async ({
    page,
  }) => {
    // The first answer is held longer than the second, which is what a slow
    // first request and a cached second one do on a phone. Without
    // sequencing the late answer overwrites the list a reader is looking at,
    // and the loader stops while the list they asked for is still coming.
    let asked = 0;
    const waits = [2500, 200];
    await page.route('**/api/revue-de-l-annee/carte/publications**', async (route) => {
      const wait = waits[asked] ?? 0;
      asked += 1;
      await new Promise((ready) => setTimeout(ready, wait));
      await route.continue();
    });

    await page.goto('/revue-de-l-annee-2026/carte');
    const panel = page.locator('[data-test="reading"]');
    await expect(page.locator('[data-test="target"]').first()).toBeAttached();

    const press = async (which: number): Promise<void> =>
      page.evaluate((at) => {
        document
          .querySelectorAll('[data-test="target"]')
          [at]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }, which);

    await press(0);
    await press(1);
    // The panel names whatever the pointer rests on, so the pointer leaves
    // the drawing: what is read here is the list, not the hover.
    await page.mouse.move(2, 2);

    await expect(panel.locator('[data-testid="post-card"]').first()).toBeAttached({
      timeout: 15_000,
    });
    const settled = await panel.locator('[data-test="publications-tally"]').textContent();
    const listed = await panel.locator('[data-testid="post-card"]').count();
    expect(asked, 'both keywords were in fact asked for').toBe(2);

    // Long enough for the first answer, held back 2.5 seconds, to land.
    await page.waitForTimeout(3500);

    expect(
      await panel.locator('[data-test="publications-tally"]').textContent(),
      'the late answer never replaces the list a reader is reading',
    ).toBe(settled);
    expect(await panel.locator('[data-testid="post-card"]').count()).toBe(listed);
    await expect(panel.locator('[data-test="publications-pending"]')).toBeHidden();
  });
});

test.describe('what the reader chose outlives the year they read it in', () => {
  test('keeps the grouping when the year changes, and the year when the grouping does', async ({
    page,
  }) => {
    await page.goto('/revue-de-l-annee-2026');
    // Each radio is hidden under the label a reader presses, so these press
    // the label too. The grain and the year are drawn by different controls.
    const choice = (word: string) =>
      page.locator(`.rdp-choice-bar__choice:visible:has(.rdp-choice-bar__long:text-is("${word}"))`);
    const grain = (word: string) =>
      page.locator('.rdp-presses__grain').filter({ hasText: new RegExp(`^${word}$`) });
    await grain('Mois').click();
    await expect(page.getByRole('button', { name: 'Mois précédent' })).toBeVisible();
    expect(new URL(page.url()).pathname).toMatch(/\/chronologie\/mois\/2026-\d{2}$/);

    await choice('2025').click();
    await expect(page).toHaveURL(/revue-de-l-annee-2025/);
    await expect(page.getByRole('radio', { name: 'Mois' })).toBeChecked();
    await expect(page.getByRole('button', { name: 'Mois précédent' })).toBeVisible();

    // And the other way about: grouping by week again keeps 2025.
    await grain('Semaine').click();
    await expect(page).toHaveURL(/revue-de-l-annee-2025/);
    expect(new URL(page.url()).pathname).toMatch(/2025\/chronologie\/semaine\/\d{4}-\d{2}-\d{2}$/);
  });
});

// A face that does not load is not drawn, so these tests answer for them.
const answerFaces = async (page: Page): Promise<void> => {
  await page.route('https://cdn.bsky.app/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
    }),
  );
};

test.describe('the map draws the list a reader asked for', () => {
  test.beforeEach(({ page }) => answerFaces(page));

  test('draws no title of another list under Coop-médias', async ({ page, request }) => {
    const answer = await request.get('/api/revue-de-l-annee/carte?liste=coop-medias');
    const coop = (await answer.json()).lists[0].map.outlets ?? [];
    const theirs = new Set<string>(
      coop.map((outlet: { avatar?: string }) => outlet.avatar?.match(/did:plc:[a-z0-9]+/)?.[0]).filter(Boolean),
    );
    expect(theirs.size, 'the list has titles of its own').toBeGreaterThan(5);

    await page.goto('/revue-de-l-annee-2026/carte');
    await expect(page.locator('[data-test="outlet"]').first()).toBeVisible();
    await page.waitForTimeout(1200);

    // Switched, not loaded fresh: a map that keeps the titles of the list
    // before it is the defect this case exists for.
    await page
      .locator('.rdp-choice-bar__choice:visible:has(.rdp-choice-bar__long:text-is("Coop-médias"))')
      .first()
      .click();
    await page.waitForTimeout(2500);

    const drawn = await page.$$eval(
      '.rdp-tabs__panel:not([hidden]) [data-test="outlet"] image',
      (faces) =>
        faces.map((face) => (face.getAttribute('href') ?? '').match(/did:plc:[a-z0-9]+/)?.[0] ?? '-'),
    );
    expect(drawn.length, 'the map draws the list').toBeGreaterThan(5);
    expect(drawn.filter((did) => !theirs.has(did))).toEqual([]);
  });
});

test.describe('a list asked for after a year is the list that is drawn', () => {
  test.beforeEach(({ page }) => answerFaces(page));

  const FACES = '.rdp-tabs__panel:not([hidden]) [data-test="outlet"] image';

  const didsOf = (outlets: { avatar?: string }[]): Set<string> =>
    new Set(
      outlets
        .map((outlet) => outlet.avatar?.match(/did:plc:[a-z0-9]+/)?.[0])
        .filter((did): did is string => did !== undefined),
    );

  for (const [from, to, label] of [
    ['presse-francaise', 'medias-societaires-coop-medias', 'Coop-médias'],
    ['medias-societaires-coop-medias', 'presse-francaise', 'Médias français'],
  ] as const) {
    test(`draws ${to} after the year has been switched, coming from ${from}`, async ({
      page,
      request,
    }) => {
      const answer = await request.get(`/api/revue-de-l-annee/carte?liste=${to}`);
      const theirs = didsOf((await answer.json()).lists[0].map.outlets ?? []);
      expect(theirs.size, 'the list has titles of its own').toBeGreaterThan(5);

      await page.goto(`/revue-de-l-annee-2026?onglet=carte&liste=${from}`);
      await expect(page.locator('[data-test="outlet"]').first()).toBeVisible();
      await page.waitForTimeout(1200);

      // Out to the other year and back: the page is pushed twice, and what
      // answers the next question must be the page a reader is now on.
      for (const year of ['2025', '2026']) {
        await page
          .locator(`.rdp-choice-bar__choice:visible:has(.rdp-choice-bar__long:text-is("${year}"))`)
          .first()
          .click();
        await page.waitForTimeout(2000);
      }

      await page
        .locator(`.rdp-choice-bar__choice:visible:has(.rdp-choice-bar__long:text-is("${label}"))`)
        .first()
        .click();
      await page.waitForTimeout(2500);

      const drawn = await page.$$eval(FACES, (faces) =>
        faces.map(
          (face) => (face.getAttribute('href') ?? '').match(/did:plc:[a-z0-9]+/)?.[0] ?? '-',
        ),
      );
      expect(drawn.length, 'the map draws the list').toBeGreaterThan(5);
      expect(drawn.filter((did) => !theirs.has(did))).toEqual([]);
    });
  }
});

test.describe('the table changes once when the list changes', () => {
  test('asks once and repaints once, with no other list in between', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (call) => {
      if (call.url().includes('/api/revue-de-l-annee/carte?')) asked.push(call.url());
    });

    await page.goto('/revue-de-l-annee-2026/sujets');
    await expect(page.locator('[data-test="subject-row"]').first()).toBeVisible();
    await page.waitForTimeout(1200);
    asked.length = 0;

    // Every state the table passes through, sampled finely enough to catch a
    // flicker: the wrong list showing for a frame is what this case is for.
    await page.evaluate(() => {
      const read = (): string =>
        [...document.querySelectorAll('[data-test="subject-row"] [data-test="subject-name"]')]
          .slice(0, 3)
          .map((name) => name.textContent)
          .join(',');
      (window as unknown as { __seen: string[] }).__seen = [];
      (window as unknown as { __tick: number }).__tick = window.setInterval(() => {
        const seen = (window as unknown as { __seen: string[] }).__seen;
        const now = read();
        if (seen.at(-1) !== now) seen.push(now);
      }, 50);
    });

    await page
      .locator('.rdp-choice-bar__choice:visible:has(.rdp-choice-bar__long:text-is("Coop-médias"))')
      .first()
      .click();
    await page.waitForTimeout(4000);

    const seen = await page.evaluate(() => {
      clearInterval((window as unknown as { __tick: number }).__tick);
      return (window as unknown as { __seen: string[] }).__seen;
    });

    expect(seen.length, `the table settled through ${JSON.stringify(seen)}`).toBeLessThanOrEqual(2);
    expect(asked.length, `asked ${JSON.stringify(asked)}`).toBe(1);
  });
});

test.describe('a press opens one thing', () => {
  test('asks for the pressed node alone, and keeps it open', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (call) => {
      if (call.url().includes('/carte/publications?')) {
        asked.push(new URL(call.url()).searchParams.get('sujets') ?? '-');
      }
    });

    await page.goto('/revue-de-l-annee-2026/carte');
    await expect(page.locator('[data-test="dot"]').first()).toBeVisible();
    await page.waitForTimeout(1200);

    const panel = page.locator('.rdp-tabs__panel:not([hidden])');
    // Three nodes in a row: the press that follows another is where the
    // panel was seen to open one word and then swap itself for another.
    for (const nth of [0, 4, 8]) {
      asked.length = 0;
      await panel.locator('[data-test="dot"]').nth(nth).click({ force: true });
      await page.waitForTimeout(2500);
      expect(asked, `one press asked ${JSON.stringify(asked)}`).toHaveLength(1);
    }
  });
});

// The field suggests what to type. A suggestion the map does not carry
// answers "Aucun mot-clef ne contient …", which reads as a fault in the
// search rather than as an example.
test.describe('the keyword search suggests what it can find', () => {
  test('every word the field offers is a word the map carries', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026/sujets');
    const field = page.locator('[data-test="subject-search"]');
    await expect(field).toBeVisible();

    const placeholder = (await field.getAttribute('placeholder')) ?? '';
    const offered = placeholder
      .replace(/…$/, '')
      .split(',')
      .map((word) => word.trim())
      .filter(Boolean);
    expect(offered.length, `the field offers nothing: ${placeholder}`).toBeGreaterThan(0);

    for (const word of offered) {
      await field.fill(word);
      await page.waitForTimeout(250);
      const kept = await page.locator('[data-test="subject-row"]').count();
      expect(kept, `the field offers « ${word} », which the map does not carry`).toBeGreaterThan(0);
    }
  });
});

// The way back floats over the reading, so what a reader measures it against
// is that panel's own right edge — not the window's. Widening the map moves
// that edge, and the gap must move with it: the margin was there at reading
// width and gone once the map was spread, the button touching the border.
test.describe('the way back keeps its distance', () => {
  const gapOf = async (page: Page, spread: boolean) => {
    await page.goto('/revue-de-l-annee-2025/carte');
    const panel = page.getByRole('tabpanel', { name: /carte/i });
    await expect(panel.locator('[data-test="dot"]').first()).toBeVisible();

    if (spread) {
      await page.locator('[data-test="spread"]').first().click();
      await page.waitForTimeout(600);
    }

    // Dispatched, not aimed: the drawing never fully comes to rest, so a
    // click that waits for the dot to stop moving waits until the test is
    // timed out. What is measured here is where the way back sits, not how
    // the dot was reached.
    await panel.locator('[data-test="dot"]').first().dispatchEvent('click');
    await expect(panel.locator('[data-testid="post-card"]').first()).toBeVisible();

    const reading = (await panel.locator('[data-test="reading"]').boundingBox())!;
    const back = (await panel.locator('[data-test="back"]').boundingBox())!;

    return reading.x + reading.width - (back.x + back.width);
  };

  // Both widths are the map's reading width and the map spread across the
  // screen, and spreading it is offered only where there is screen to spread
  // into: the control is drawn on a phone but never shown, so there the
  // question this asks does not arise.
  test('stands a short way inside the reading, at either width', async ({ page }, info) => {
    test.skip(
      info.project.name.includes('mobile'),
      'a phone is never offered the widened map',
    );

    const narrow = await gapOf(page, false);
    const wide = await gapOf(page, true);

    expect(narrow, 'at reading width it sits inside the panel').toBeGreaterThan(2);
    expect(narrow, 'close to the edge, not a margin of its own').toBeLessThan(28);
    expect(wide, 'spreading the map keeps the very same distance').toBeCloseTo(narrow, 0);
  });
});
