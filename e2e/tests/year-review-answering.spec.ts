import { expect, test } from '@playwright/test';

// A keyword whose circle says 44 and whose panel then shows nothing is the
// page looking broken. Whatever happens, the panel accounts for it.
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
    // Not the sentence for a year that holds nothing: the two are different
    // answers and only one of them is worth asking again.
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
    // Counted on what says the word, the map's number and the list's are one
    // number. The panel can still state both — it did while the map was
    // counted by the clustering, and a unit case holds it to that — but on
    // this page a keyword has one count and the sentence says it plainly.
    await expect(tally).toHaveText(/^\d[\d\u202f\u00a0 ]*\s+publications?\s+disent/);
    const listed = await page.locator('[data-test="reading"] [data-testid="post-card"]').count();
    const said = (await tally.textContent()) ?? '';
    expect(Number((said.match(/^[\d\u202f\u00a0 ]+/)?.[0] ?? '').replace(/[^0-9]/g, ''))).toBe(
      listed,
    );
  });
});

// The list is the intersection of two filters: the year the review walks, and
// the keyword the reader pressed. Either one dropped would list publications
// the page is not about.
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

// One panel, one keyword. The name at the top, the word the sentence quotes
// and the publications under it all belong together — pointing at a second
// keyword while the first is open used to put "eau" over twelve articles
// that say "climat".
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

    await press('climat');
    await expect(page.locator('[data-test="publications"] li').first()).toBeAttached({
      timeout: 15_000,
    });

    // Point at another keyword: the drawing may light it, the panel may not
    // take its name.
    await point('eau');
    await page.waitForTimeout(800);

    const named = (await page.locator('.rdp-topic-map__reading-name').textContent())?.trim() ?? '';
    const said = (await page.locator('[data-test="publications-tally"]').textContent()) ?? '';
    const quoted = said.match(/[«"“]\s*([^»"”]+?)\s*[»"”]/)?.[1] ?? '';

    expect(named, 'the panel named a keyword while listing another').toContain(quoted);
    expect(named.toLowerCase()).toContain('climat');
  });
});

// The word is the biggest thing a reader can aim at, and on a phone it is
// the only one worth aiming at. It carried a press handler that the style
// sheet had been cancelling, so tapping a keyword named nothing, asked for
// nothing, and left the panel holding a count over an empty box.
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

// The number on the map is the list under it. The map was counted by the
// clustering that gathered the articles — "Gaza" stood at 222 for 2026 and
// listed 73, the other 149 saying Israël or la Cisjordanie without ever
// saying Gaza — and a reader had no way to tell which number was theirs.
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
      const where = await page.evaluate((word) => {
        const label = [...document.querySelectorAll('[data-test="label"]')].find(
          (drawn) => (drawn.textContent ?? '').trim() === word,
        );
        if (!label) return null;
        label.scrollIntoView({ block: 'center' });
        const box = label.getBoundingClientRect();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      }, said);
      if (!where) continue;

      await page.mouse.click(where.x, where.y);
      await expect(page.locator('[data-test="publications-tally"]')).toBeAttached({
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
