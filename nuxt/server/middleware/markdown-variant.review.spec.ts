import { readFileSync } from 'node:fs';
import { createEvent } from 'h3';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { getQuery } from 'h3';
import markdownVariant from './markdown-variant';

const ask = async (url: string) => {
  const request = new IncomingMessage(new Socket());
  request.url = url;
  request.method = 'GET';
  const event = createEvent(request, new ServerResponse(request));
  const body = await markdownVariant(event);

  return {
    body: String(body),
    status: event.node.res.statusCode,
    type: event.node.res.getHeader('content-type'),
    link: event.node.res.getHeader('link'),
  };
};

beforeAll(() => {
  vi.stubGlobal('getQuery', getQuery);
  vi.stubGlobal('useStorage', () => ({
    getItem: async (key: string) =>
      readFileSync(new URL(`../assets/${key}`, import.meta.url), 'utf8'),
  }));
});

afterAll(() => vi.unstubAllGlobals());

describe('the Markdown of a year review', () => {
  for (const [path, list] of [
    ['/fr-FR/revue-de-l-annee-2025', 'presse-francaise'],
    ['/fr-FR/revue-de-l-annee-2026', 'presse-francaise'],
    ['/fr-FR/revue-de-l-annee-2026/medias-societaires-coop-medias', 'medias-societaires-coop-medias'],
    ['/en-US/year-in-review-2025', 'us'],
    ['/en-US/year-in-review-2026', 'us'],
  ] as const) {
    it(`answers ${path}.md with the list that page reads`, async () => {
      const answer = await ask(`${path}.md`);

      expect(answer.status).toBe(200);
      expect(answer.type).toBe('text/markdown; charset=utf-8');
      expect(answer.link).toBe(`<https://revue-de-presse.org${path}>; rel="canonical"`);
      expect(answer.body).toContain(`\nurl: https://revue-de-presse.org${path}\n`);
      expect(answer.body).toMatch(new RegExp(`\\nlist: ${list}\\n`));
    });
  }

  it('keeps to its edition when the query names a list of another', async () => {
    const answer = await ask('/en-US/year-in-review-2026.md?liste=presse-francaise');

    expect(answer.link).toContain('/en-US/year-in-review-2026>');
  });

  it('answers 404 for a year nobody collected', async () => {
    expect((await ask('/en-US/year-in-review-2019.md')).status).toBe(404);
  });
});
