import { expect, test } from '@playwright/test';

// A closed year does not change, so its review is answered from the edge long
// after midnight, whichever view of it is asked for.
for (const path of [
  '/fr-FR/revue-de-l-annee-2025',
  '/fr-FR/revue-de-l-annee-2025/carte',
  '/fr-FR/revue-de-l-annee-2025/chronologie',
  '/en-US/year-in-review-2026',
]) {
  test(`${path} is kept for thirty days`, async ({ request }) => {
    const answer = await request.get(path);

    expect(answer.status()).toBe(200);
    expect(answer.headers()['netlify-cdn-cache-control']).toContain('stale-while-revalidate=2592000');
  });
}
