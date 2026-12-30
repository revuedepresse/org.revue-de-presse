import { test, expect } from '@playwright/test';

// The wordmark beside the mark is allowed to be cut short on a narrow
// screen, and for its ellipsis to engage the boxes around it were told they
// may shrink. That release reaches every flex item in them, the mark
// included, so on the narrowest phones it was drawn as a dot a few pixels
// across while the row it sits in overflowed.
//
// The assertion is on the mark's drawn box, not on a style rule: a rule can
// be declared and still lose to the shrink that squeezes the row.
//
// The squeeze needs a header crowded enough to overflow, which here means
// the edition switch: with it the mark was drawn at 17.8 of the 32 pixels
// it asks for, matching what the published site draws.

const NARROW = [
  { width: 320, name: 'the narrowest phone' },
  { width: 360, name: 'a narrow phone' },
  { width: 393, name: 'a recent phone' },
  { width: 430, name: 'a large phone' },
  { width: 480, name: 'a phone held sideways' },
  { width: 520, name: 'the width where the brand returns' },
  { width: 560, name: 'just above it' },
  { width: 600, name: 'a small tablet' },
  { width: 768, name: 'a tablet' },
  { width: 1024, name: 'a laptop' },
];

for (const { width, name } of NARROW) {
  test(`the logo keeps its size on ${name}, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 852 });
    await page.goto('/');

    const mark = page.locator('.rdp-logo svg').first();
    await expect(mark).toBeVisible();

    const drawn = await mark.evaluate((node) => {
      const box = node.getBoundingClientRect();
      return { width: box.width, height: box.height };
    });

    // The mark is asked for 32 CSS pixels at this size. A little under is
    // rounding; a dot is the defect.
    expect(drawn.width).toBeGreaterThanOrEqual(30);
    expect(drawn.height).toBeGreaterThanOrEqual(30);
  });
}

// The brand is a name, not a label to abbreviate: "R…" reads as neither.
// Where the row cannot hold it whole it is not drawn at all, and the mark
// stands for the site on its own.
for (const { width, name } of NARROW) {
  test(`the brand is whole or absent on ${name}, at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 852 });
    await page.goto('/');

    const wordmark = page.locator('.rdp-logo__wordmark').first();

    if ((await wordmark.count()) === 0 || !(await wordmark.isVisible())) return;

    const cut = await wordmark.evaluate((node) => {
      const box = node.getBoundingClientRect();
      const header = node.closest('header')?.getBoundingClientRect();
      return {
        drawn: Math.round(box.width),
        whole: node.scrollWidth,
        spillsOut: header ? Math.round(box.right - header.right) : 0,
      };
    });

    // A box narrower than the text it holds is a box that cut the text.
    expect(cut.drawn).toBeGreaterThanOrEqual(cut.whole);
    // Drawn whole by running over the controls beside it is not drawn whole.
    expect(cut.spillsOut).toBeLessThanOrEqual(1);
  });
}
