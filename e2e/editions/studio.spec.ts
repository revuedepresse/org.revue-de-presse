import { test, expect } from '@playwright/test';
import { STUDIO_TOKEN } from '../support/studioToken';

const basic = (password: string): Record<string, string> => ({
  authorization: `Basic ${Buffer.from(`studio:${password}`).toString('base64')}`,
});

test.describe('the publishing studio, where a token is set', () => {
  for (const path of ['/studio/tiktok', '/api/tiktok/renders', '/API/tiktok/renders', '/api//tiktok/renders']) {
    test(`asks who is there before answering ${path}`, async ({ request }) => {
      expect([401, 404]).toContain((await request.get(path)).status());
      expect([401, 404]).toContain(
        (await request.get(path, { headers: basic('not-the-token') })).status(),
      );
    });
  }

  test('asks in the way a browser knows how to answer', async ({ request }) => {
    const refused = await request.get('/studio/tiktok');
    expect(refused.status()).toBe(401);
    expect(refused.headers()['www-authenticate']).toMatch(/^Basic /);
  });

  test('answers its operator', async ({ request }) => {
    const renders = await request.get('/api/tiktok/renders', { headers: basic(STUDIO_TOKEN) });
    expect(renders.status()).toBe(200);
    expect(await renders.json()).toEqual({ dates: [] });
  });
});

test.describe('the studio in the browser of its operator', () => {
  test.use({ httpCredentials: { username: 'studio', password: STUDIO_TOKEN } });

  test('opens, and its own calls carry the credential', async ({ page }) => {
    const listed = page.waitForResponse((answer) => answer.url().includes('/api/tiktok/renders'));
    await page.goto('/studio/tiktok');
    await expect(page.getByRole('heading', { name: 'Publier sur TikTok' })).toBeVisible();
    expect((await listed).status()).toBe(200);
  });
});
