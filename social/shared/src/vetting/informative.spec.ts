import { describe, expect, it } from 'vitest';
import { withholdsVerdict } from './informative.ts';
import { gatherEvidence, type Fetcher } from './gather.ts';
import type { Evidence } from './evidence.ts';
import { TIKTOK } from './platforms.ts';

function evidence(over: Partial<Evidence> = {}): Evidence {
  return {
    publisherHandle: 'sfchronicle.com',
    website: 'sfchronicle.com',
    websiteSource: 'handle',
    websiteNamesPublisher: true,
    pagesNamedPublisher: true,
    declarations: [],
    resolutions: [],
    pagesRead: ['https://sfchronicle.com/'],
    pagesFailed: [],
    ...over,
    backlinks: over.backlinks ?? [],
  };
}

async function gatherTikTok(publisherHandle: string, web: Fetcher): Promise<Evidence> {
  return (await gatherEvidence(publisherHandle, [TIKTOK], web)).get('tiktok') as Evidence;
}

const CHALLENGE =
  '<html><head><title>Client Challenge</title></head><body><script>verify()</script></body></html>';

describe('withholding a verdict a run cannot justify', () => {
  it('withholds when pages answered but named neither the publisher nor an account', () => {
    expect(withholdsVerdict(evidence({ pagesNamedPublisher: false }))).toBe(true);
  });

  it('reports a publisher whose own pages name it and declare nothing', () => {
    expect(withholdsVerdict(evidence({ pagesNamedPublisher: true }))).toBe(false);
  });

  it('reports a publisher that declared an account', () => {
    expect(
      withholdsVerdict(
        evidence({
          pagesNamedPublisher: false,
          declarations: [{ username: 'sfchronicle', declaredOn: 'https://sfchronicle.com/', inSameAs: true }],
        }),
      ),
    ).toBe(false);
  });

  it('withholds when none of a publisher\u2019s pages could be read', async () => {
    const gathered = await gatherTikTok('thehill.com', async () => new Response('', { status: 503 }));

    expect(gathered.pagesRead).toEqual([]);
    expect(withholdsVerdict(gathered)).toBe(true);
  });

  it('reports a publisher that has no site to read', () => {
    expect(
      withholdsVerdict(evidence({ website: null, pagesRead: [], pagesNamedPublisher: false })),
    ).toBe(false);
  });

  it('withholds for a bot challenge served with 200', async () => {
    const gathered = await gatherTikTok('sfchronicle.com', async (url) =>
      url.includes('oembed')
        ? new Response(JSON.stringify({ author_name: 'San Francisco Chronicle' }), { status: 200 })
        : new Response(CHALLENGE, { status: 200 }),
    );

    expect(gathered.pagesRead.length).toBeGreaterThan(0);
    expect(gathered.pagesNamedPublisher).toBe(false);
    expect(withholdsVerdict(gathered)).toBe(true);
  });

  it('reports the same publisher when its real pages come back', async () => {
    const real = '<html><body><h1>San Francisco Chronicle</h1></body></html>';
    const gathered = await gatherTikTok('sfchronicle.com', async (url) =>
      url.includes('oembed')
        ? new Response(JSON.stringify({ author_name: 'San Francisco Chronicle' }), { status: 200 })
        : new Response(real, { status: 200 }),
    );

    expect(gathered.pagesNamedPublisher).toBe(true);
    expect(withholdsVerdict(gathered)).toBe(false);
  });
});
