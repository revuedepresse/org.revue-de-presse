import { expect, test } from '@playwright/test';
import { DEFAULT_AVATAR, fallBackToDefault } from '../../design-system/src/utils/default-avatar';

// A real address that Bluesky has purged: the outlet changed its picture and
// the old one is gone. This is the state that put a broken square on the page.
const RETIRED =
  'https://cdn.bsky.app/img/avatar/plain/did:plc:d4mzml4o35ineocvaluv5vss/'
  + 'bafkreiaf7sepytin5z7hdw47txz3fbprmaofqd6om3l75pmw7x5cgadjta';

test('a picture that no longer answers becomes the drawn figure, not a broken square', async ({
  page,
}) => {
  await page.setContent(
    `<img id="face" width="48" height="48" onerror="${fallBackToDefault.replaceAll('"', '&quot;')}" src="${RETIRED}">`,
  );

  await expect
    .poll(async () => page.evaluate(() => (document.getElementById('face') as HTMLImageElement).src))
    .toContain('data:image/svg+xml');

  const drawn = await page.evaluate(
    () => (document.getElementById('face') as HTMLImageElement).naturalWidth,
  );

  expect(drawn).toBeGreaterThan(0);
  expect(DEFAULT_AVATAR.length).toBeLessThan(400);
});
