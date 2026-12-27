import { test, expect, devices } from '@playwright/test';

// The configurations whose server guess and viewport answer disagree. Asserted
// by node identity, not by layout shift: a wholesale subtree swap moves
// nothing, so CLS reads about zero through it.
const MISMATCHES = [
  {
    name: 'a desktop window narrower than the breakpoint',
    context: { viewport: { width: 500, height: 900 } },
  },
  {
    name: 'a phone held sideways',
    context: { ...devices['Pixel 5'], viewport: { width: 852, height: 393 } },
  },
];

// Runs before anything of the application does, so the nodes it keeps are the
// ones the server sent.
const STAMP = () => {
  const stamp = (): void => {
    const main = document.querySelector('main');
    if (!main || (window as { __stamped?: unknown }).__stamped !== undefined) return;
    (window as { __stamped?: { main: Element; post: Element | null } }).__stamped = {
      main,
      post: document.querySelector('.rdp-app__post-item'),
    };
  };
  document.addEventListener('readystatechange', stamp, true);
  new MutationObserver(stamp).observe(document.documentElement, { childList: true, subtree: true });
};

test.describe('the layout the server sent survives the client correcting it', () => {
  for (const { name, context: options } of MISMATCHES) {
    test(`keeps the server's markup for ${name}`, async ({ browser, baseURL }, info) => {
      // Each case brings its own request headers, so one project runs it.
      test.skip(info.project.name !== 'nuxt-desktop-functional', 'covered once');

      const context = await browser.newContext({ ...options, baseURL });
      await context.addInitScript(STAMP);
      const page = await context.newPage();

      await page.goto('/', { waitUntil: 'load' });
      await page.waitForFunction(() => {
        const nuxt = (window as { useNuxtApp?: () => { isHydrating?: boolean } }).useNuxtApp;
        return typeof nuxt === 'function' && nuxt().isHydrating === false;
      });

      const kept = await page.evaluate(() => {
        const s = (window as { __stamped?: { main: Element; post: Element | null } }).__stamped;
        return {
          stamped: s !== undefined,
          mainStillThere: s?.main.isConnected === true,
          mainIsStillTheOne: s?.main === document.querySelector('main'),
          postStillThere: s?.post === null || s?.post?.isConnected === true,
        };
      });

      expect(kept.stamped, 'nothing was stamped: the probe never saw the served markup').toBe(true);
      expect(kept.mainStillThere, 'the main the server sent was thrown away at mount').toBe(true);
      expect(kept.mainIsStillTheOne, 'the page is showing a different main than the one served').toBe(true);
      expect(kept.postStillThere, 'the first post the server sent was thrown away at mount').toBe(true);

      await context.close();
    });
  }
});
