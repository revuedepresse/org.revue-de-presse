import { describe, expect, it, vi } from 'vitest';
import {
  EditionNotPublishedError,
  assertEditionPublished,
} from '../src/render/editionPublished.ts';

const BASE = 'https://revue-de-presse.org';

describe('a list is published only when the site serves its page', () => {
  it('refuses a list whose page answers 404, naming the address', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('', { status: 404 }));

    await expect(assertEditionPublished(BASE, '2026-12-26', 'us-media', fetchMock as never))
      .rejects.toThrow(EditionNotPublishedError);

    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain('/en-US/2026-12-26/news-of-saturday-december-26-2026');
  });

  it('admits a list the site serves', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('', { status: 200 }));

    await expect(assertEditionPublished(BASE, '2026-12-26', 'fr', fetchMock as never))
      .resolves.toBeUndefined();
  });

  it('admits a list whose page redirects, as a prefixed edition will', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('', { status: 200 }));

    await expect(assertEditionPublished(BASE, '2026-12-26', 'fr', fetchMock as never))
      .resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: 'follow' });
  });

  it('leaves anything but a 404 to the renderer, rather than skipping the day', async () => {
    for (const answer of [500, 502, 403]) {
      const fetchMock = vi.fn().mockResolvedValue(new Response('', { status: answer }));
      await expect(assertEditionPublished(BASE, '2026-12-26', 'fr', fetchMock as never))
        .resolves.toBeUndefined();
    }
  });

  it('leaves a request that could not be made to the renderer too', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('fetch failed'));

    await expect(assertEditionPublished(BASE, '2026-12-26', 'fr', fetchMock as never))
      .resolves.toBeUndefined();
  });
});
