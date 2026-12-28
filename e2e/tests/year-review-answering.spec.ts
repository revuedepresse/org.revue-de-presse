import { expect, test } from '@playwright/test';

// Whatever happens to the request, the panel accounts for it.
test.describe('the year review, when a list cannot be fetched', () => {
  test.use({ serviceWorkers: 'block' });

  test('says the list could not be fetched, and fetches it when asked again', async ({ page }) => {
    let refuse = true;
    await page.route('**/api/revue-de-l-annee/carte/publications**', async (route) => {
      if (refuse) return route.abort('failed');
      return route.continue();
    });

    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="target"]').first()).toBeAttached();
    await page.waitForTimeout(2000);

    await page.evaluate(() => {
      document
        .querySelectorAll('[data-test="target"]')[0]
        ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const failed = page.locator('[data-test="publications-failed"]');
    await expect(failed, 'a request that failed leaves the panel saying nothing').toBeAttached({
      timeout: 10_000,
    });
    // Not the sentence for a year that holds nothing.
    await expect(page.locator('[data-test="publications-empty"]')).toHaveCount(0);

    refuse = false;
    await page.locator('[data-test="publications-again"]').click();
    await expect(page.locator('[data-test="publications"] li').first()).toBeAttached({
      timeout: 15_000,
    });
    await expect(failed).toHaveCount(0);
  });

  test('says nothing about a keyword that is only pointed at', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="target"]').first()).toBeAttached();
    await page.waitForTimeout(2000);

    await page.evaluate(() => {
      document
        .querySelectorAll('[data-test="target"]')[0]
        ?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    });
    await page.waitForTimeout(600);

    await expect(page.locator('[data-test="publications-empty"]')).toHaveCount(0);
    await expect(page.locator('[data-test="publications-failed"]')).toHaveCount(0);
  });

  test('states one count for a keyword, the one its list holds', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="target"]').first()).toBeAttached();
    await page.waitForTimeout(2500);

    await page.evaluate(() => {
      const label = [...document.querySelectorAll('[data-test="label"]')].find(
        (text) => text.textContent?.trim() === 'loup',
      );
      label?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });

    const tally = page.locator('[data-test="publications-tally"]');
    await expect(tally).toBeAttached({ timeout: 15_000 });
    // One count per keyword here; the two-count sentence is held by a unit
    // case, for a count whose list cannot reach it.
    await expect(tally).toHaveText(/^\d[\d\u202f\u00a0 ]*\s+publications?\s+contiennent/);
    const listed = await page.locator('[data-test="reading"] [data-testid="post-card"]').count();
    const said = (await tally.textContent()) ?? '';
    expect(Number((said.match(/^[\d\u202f\u00a0 ]+/)?.[0] ?? '').replace(/[^0-9]/g, ''))).toBe(
      listed,
    );
  });
});

// The list is the year the review walks intersected with the keyword.
test.describe('the year review, listing only its own year', () => {
  test.use({ serviceWorkers: 'block' });

  for (const year of [2026, 2025]) {
    test(`lists only publications of ${year} under a keyword`, async ({ page }) => {
      const answered: string[] = [];
      page.on('response', async (reply) => {
        if (!reply.url().includes('/carte/publications')) return;
        const body = (await reply.json().catch(() => null)) as { posts?: { at?: string }[] } | null;
        for (const post of body?.posts ?? []) answered.push(String(post.at).slice(0, 4));
      });

      await page.goto(`/revue-de-l-annee-${year}?onglet=carte&liste=fr`);
      await expect(page.locator('[data-test="target"]').first()).toBeAttached();
      await page.waitForTimeout(2500);

      await page.evaluate(() => {
        document
          .querySelectorAll('[data-test="target"]')[0]
          ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      });
      await expect(page.locator('[data-test="publications"] li').first()).toBeAttached({
        timeout: 15_000,
      });

      // The answer carries both years — that is the filter's whole purpose.
      expect(
        new Set(answered).size,
        `the endpoint answered with one year only (${[...new Set(answered)].join(', ')}), so this case proves nothing`,
      ).toBeGreaterThan(1);

      const listed = await page.locator('[data-test="publications"] li time').evaluateAll((nodes) =>
        nodes.map((node) => (node.getAttribute('datetime') ?? node.textContent ?? '').trim()),
      );
      expect(listed.length).toBeGreaterThan(0);
      const strays = listed.filter((stamp) => !stamp.includes(String(year)));
      expect(strays, `publications from another year are listed under ${year}`).toEqual([]);
    });
  }
});

// One panel, one keyword: the name, the quoted word and the list agree.
test.describe('the year review, naming what it lists', () => {
  test.use({ serviceWorkers: 'block' });

  test('keeps the name, the sentence and the list on the same keyword', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="target"]').first()).toBeAttached();
    await page.waitForTimeout(2500);

    const press = async (word: string): Promise<void> =>
      page.evaluate((said) => {
        [...document.querySelectorAll('[data-test="label"]')]
          .find((text) => text.textContent?.trim() === said)
          ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }, word);

    const point = async (word: string): Promise<void> =>
      page.evaluate((said) => {
        [...document.querySelectorAll('[data-test="label"]')]
          .find((text) => text.textContent?.trim() === said)
          ?.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
      }, word);

    // The map labels only the regions that fit, and which those are moves
    // with the corpus: the words to press are the ones it drew.
    const drawn = (await page.locator('[data-test="label"]').allTextContents())
      .map((word) => word.trim())
      .filter((word) => word.length > 0);
    const [opened, other] = drawn;
    expect(opened, 'the map drew no keyword to press').toBeTruthy();
    expect(other, 'the map drew only one keyword').toBeTruthy();

    await press(opened!);
    await expect(page.locator('[data-test="publications"] li').first()).toBeAttached({
      timeout: 15_000,
    });

    // Point at another keyword: the drawing may light it, the panel may not
    // take its name.
    await point(other!);
    await page.waitForTimeout(800);

    const named = (await page.locator('.rdp-topic-map__reading-name').textContent())?.trim() ?? '';
    const said = (await page.locator('[data-test="publications-tally"]').textContent()) ?? '';
    const quoted = said.match(/[«"“]\s*([^»"”]+?)\s*[»"”]/)?.[1] ?? '';

    expect(named, 'the panel named a keyword while listing another').toContain(quoted);
    expect(named.toLowerCase()).toContain(opened!.toLowerCase());
  });
});

// A keyword opens when the word it is drawn by is tapped.
test.describe('the year review, pressed by its words', () => {
  test.use({ serviceWorkers: 'block' });

  test('lists a keyword when its word is tapped', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', (call) => {
      if (call.url().includes('/carte/publications')) asked.push(call.url());
    });

    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="label"]').first()).toBeAttached();
    await page.waitForTimeout(2500);

    const word = page.locator('[data-test="label"]').first();
    const said = (await word.textContent())?.trim() ?? '';
    await word.scrollIntoViewIfNeeded();
    const box = await word.boundingBox();
    expect(box, 'the word is drawn').not.toBeNull();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2);

    await expect(page.locator('[data-test="publications-tally"]')).toBeAttached({
      timeout: 15_000,
    });
    expect(asked.length, `tapping the word "${said}" asked for nothing`).toBeGreaterThan(0);
    expect(
      (await page.locator('.rdp-topic-map__reading-name').textContent())?.trim(),
    ).toContain(said);
  });
});

// The number a keyword states is the length of its own list.
test.describe('the year review, counting what it lists', () => {
  test.use({ serviceWorkers: 'block' });

  test('says of a keyword the number its own list holds', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2026?onglet=carte&liste=fr');
    await expect(page.locator('[data-test="label"]').first()).toBeAttached();
    await page.waitForTimeout(2500);

    const words = await page.locator('[data-test="label"]').evaluateAll((drawn) =>
      drawn.map((word) => (word.textContent ?? '').trim()).filter(Boolean),
    );
    expect(words.length, 'the map is drawn').toBeGreaterThan(5);

    // A handful across the range, the widest keyword included.
    for (const said of [words[0]!, words[Math.floor(words.length / 2)]!, words.at(-1)!]) {
      // Dispatched on the keyword itself rather than aimed at a remembered
      // point. The drawing never comes fully to rest, so coordinates read a
      // moment earlier land on whichever keyword has drifted under them, and
      // a click that waits for the element to stop waits for ever. What this
      // test asks is whether the count matches the list, not where the
      // pointer landed; pressing by its word is covered on its own below.
      const label = page.locator('[data-test="label"]', { hasText: new RegExp(`^${said}$`) }).first();
      if ((await label.count()) === 0) continue;

      await label.dispatchEvent('click');
      // The tally of the keyword before is still on screen the instant after
      // the press: waiting for it to name this one is what makes the count
      // and the cards below it the same keyword's.
      await expect(page.locator('[data-test="publications-tally"]')).toContainText(said, {
        timeout: 15_000,
      });

      const tally = (await page.locator('[data-test="publications-tally"]').textContent()) ?? '';
      const listed = await page.locator('[data-test="reading"] [data-testid="post-card"]').count();
      const counted = (tally.match(/\d[\d\u202f\u00a0 ]*/g) ?? []).map((found) =>
        Number(found.replace(/[^0-9]/g, '')),
      );

      expect(counted[0], `"${said}": the count stated is not the list`).toBe(listed);
      // Counted on what says the word, the two numbers are one: a keyword
      // never stands at a number its own list cannot reach.
      expect(counted.length, `"${said}" states two counts: "${tally}"`).toBe(1);
    }
  });
});

// Choosing a list reshapes what is open under it, not only the counters.
test.describe('the year review, changing the list under an open keyword', () => {
  test.use({ serviceWorkers: 'block' });

  const countOf = (text: string): number =>
    Number((text.match(/^[\d\u202f\u00a0 ]+/)?.[0] ?? '').replace(/[^0-9]/g, ''));

  test('re-asks for what is open when the list changes', async ({ page }) => {
    await page.goto('/revue-de-l-annee-2025?onglet=sujets&liste=fr');
    await expect(page.locator('[data-test="subject-row"]').first()).toBeVisible();

    await page.locator('[data-test="open-publications"]').first().click();
    const tally = page.locator('[data-test="publications-tally"]');
    await expect(tally).toBeAttached({ timeout: 15_000 });
    const under = countOf((await tally.textContent()) ?? '');
    expect(under, 'the keyword lists something under the first list').toBeGreaterThan(0);

    // The same keyword, read against another list of titles.
    await page
      .locator('.rdp-choice-bar__choice:visible:has(.rdp-choice-bar__long:text-is("Coop-médias"))')
      .first()
      .click();
    await page.waitForTimeout(3000);

    // The count to compare is the open keyword's own. Another list reorders
    // the table, so the first row is not necessarily the row that is open.
    const opened = page.locator('[data-test="open-publications"][aria-expanded="true"]').first();
    await expect(opened).toBeVisible();
    const stated = countOf((await opened.textContent()) ?? '');
    const now = countOf((await tally.textContent()) ?? '');
    const listed = await page
      .locator('[data-test="publications"] [data-testid="post-card"]')
      .count();

    expect(now, 'the open list still holds the other list’s publications').toBe(stated);
    expect(listed, 'the cards are the ones the count states').toBe(now);
  });
});
