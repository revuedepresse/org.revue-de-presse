import { describe, expect, it } from 'vitest';
import { gatherEvidence, resolveUsername } from '../src/vetting/gather.ts';
import { TIKTOK } from '../src/vetting/platforms.ts';

function refusal(status: number): { response: Response; cancelled: () => boolean } {
  let cancelled = false;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"error":"not found"}'));
    },
    cancel() {
      cancelled = true;
    },
  });
  return { response: new Response(body, { status }), cancelled: () => cancelled };
}

describe('a refused request', () => {
  it('releases the connection the oEmbed reply holds', async () => {
    const refused = refusal(400);
    const resolution = await resolveUsername('nobody', async () => refused.response, TIKTOK);

    expect(resolution).toEqual({ username: 'nobody', exists: false });
    expect(refused.cancelled()).toBe(true);
  });

  it('releases the connection a page that answers 404 holds', async () => {
    const refusals: Array<() => boolean> = [];
    await gatherEvidence('telerama.bsky.social', [TIKTOK], async (url) => {
      if (url.includes('oembed')) return new Response('{}', { status: 400 });
      const refused = refusal(404);
      refusals.push(refused.cancelled);
      return refused.response;
    });

    expect(refusals.length).toBeGreaterThan(0);
    expect(refusals.every((wasCancelled) => wasCancelled())).toBe(true);
  });
});
