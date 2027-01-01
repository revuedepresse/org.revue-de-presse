import { test, expect } from '@playwright/test';

test('an address that is almost right is sent to the right one in a single hop', async ({ request }) => {
  for (const [from, to] of [
    ['/fr-FR/', '/fr-FR'],
    ['/en-US/legal-notice/?a=1', '/en-US/legal-notice?a=1'],
    ['/fr-FR/2026-05-12', '/fr-FR/2026-05-12/actualites-du-mardi-12-mai-2026'],
    ['/en-US/2026-05-12/', '/en-US/2026-05-12/news-of-tuesday-may-12-2026'],
    ['/archives/2026-05', '/fr-FR/archives/2026-05'],
  ] as const) {
    const answer = await request.get(from, { maxRedirects: 0 });
    expect(answer.status(), from).toBe(301);
    expect(answer.headers().location, from).toBe(to);
    expect((await request.get(to, { maxRedirects: 0 })).status(), to).toBe(200);
  }
});

test('a translated page names both languages, a day names neither', async ({ request }) => {
  const languages = async (path: string) =>
    [...(await (await request.get(path)).text()).matchAll(/<link[^>]*hreflang="([^"]+)"/g)].map((found) => found[1]);

  expect((await languages('/fr-FR/mentions-legales')).sort()).toEqual(['en-US', 'fr-FR']);
  expect((await languages('/en-US/legal-notice')).sort()).toEqual(['en-US', 'fr-FR']);
  expect(await languages('/en-US/2026-05-12/news-of-tuesday-may-12-2026')).toEqual([]);
});

test('the home page of each edition is its own canonical', async ({ request }) => {
  for (const home of ['/fr-FR', '/en-US']) {
    expect(await (await request.get(home)).text()).toContain(`rel="canonical" href="https://revue-de-presse.org${home}"`);
  }
});
