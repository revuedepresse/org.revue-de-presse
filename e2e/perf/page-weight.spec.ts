import { test, expect } from '@playwright/test';
import { gzipSync } from 'node:zlib';

// The year review is one page carrying a year: 117 periods, 570 quotes, 53
// subjects, 159 outlet badges. It was served with every quote of every
// period, 440 KB of them, to show one week — so these are the budgets that
// keep the page it serves and the data it carries apart.
//
// A budget nobody measures passes every build, so each number here is the
// measured weight with room above it, not a round figure.
const BUDGETS = {
  // The document as a host sends it, compressed: measured at 72 KiB.
  packed: 90_000,
  // The data the page is hydrated from: measured at 117 KiB, which is the
  // map of subjects, the comparison grid, the themes and the index of the
  // year's 117 periods — all of it drawn or tabulated on the page. The
  // quotes of the periods nobody is looking at used to be in here too, and
  // tripled it.
  payload: 135_000,
};

const WEIGHED = ['/revue-de-l-annee-2026', '/revue-de-l-annee-2025'] as const;

for (const path of WEIGHED) {
  test(`is served light enough to read on a slow line: ${path}`, async ({ request }) => {
    const answer = await request.get(path);
    expect(answer.status()).toBe(200);
    const document = await answer.text();

    const packed = gzipSync(Buffer.from(document, 'utf8'), { level: 9 }).byteLength;
    const payload = /data-nuxt-data="nuxt-app"[^>]*>([\s\S]*?)<\/script>/.exec(document)?.[1] ?? '';

    expect(
      packed,
      `${path} is ${Math.round(packed / 1024)} KiB compressed, over the ${Math.round(BUDGETS.packed / 1024)} KiB budget`,
    ).toBeLessThan(BUDGETS.packed);

    expect(payload.length, `${path} carries no payload at all — the budget below would pass on nothing`).toBeGreaterThan(5_000);
    expect(
      payload.length,
      `${path} hydrates from ${Math.round(payload.length / 1024)} KiB of data, over the ${Math.round(BUDGETS.payload / 1024)} KiB budget`,
    ).toBeLessThan(BUDGETS.payload);
  });
}
