import { expect, test } from '@playwright/test';

// A picture still on its way is stood for by a sketch of itself, drawn from
// a code the API sends and asking for no request of its own.

test('a picture that has not arrived shows its sketch', async ({ page }) => {
  await page.route(/\/pictures\/own-/, () => {});
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const box = page.locator('.rdp-bsky-post__illustration[style*="data:image/svg+xml"]').first();
  await expect(box).toBeVisible();

  const drawn = await box.evaluate(async (element) => {
    const address = getComputedStyle(element).backgroundImage.replace(/^url\("?|"?\)$/g, '');
    const sketch = new Image();
    sketch.src = address;
    await sketch.decode();

    const canvas = new OffscreenCanvas(30, 20);
    const context = canvas.getContext('2d');
    context?.drawImage(sketch, 0, 0, 30, 20);
    const seen = context?.getImageData(0, 0, 30, 20).data ?? new Uint8ClampedArray();
    const colours = new Set<string>();
    for (let at = 0; at < seen.length; at += 4) colours.add(seen.slice(at, at + 3).join());

    return colours.size;
  });

  expect(drawn, 'the sketch is a picture, not one flat colour').toBeGreaterThan(50);
});

test('the sketch is refused to no reader by the page’s own policy', async ({ page }) => {
  const refused: string[] = [];
  page.on('console', (message) => {
    if (/Content Security Policy/.test(message.text()) && /image\/svg/.test(message.text())) refused.push(message.text());
  });
  await page.goto('/', { waitUntil: 'load' });

  await expect(page.locator('.rdp-bsky-post__illustration[style*="svg"]').first()).toBeVisible();
  expect(refused).toEqual([]);
});
