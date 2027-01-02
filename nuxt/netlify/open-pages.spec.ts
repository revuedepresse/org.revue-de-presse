import { describe, expect, it } from 'vitest';
import { LATEST_YEAR_REVIEW } from '../utils/year-reviews';
import { LAYOUTS, PAGES, WAITS_MS, copyOf, keepPages, openPages, reportKept } from './plugins/open-pages/open-pages.js';

describe('opening the main pages', () => {
  it('opens each one for each layout the edge keeps apart', async () => {
    const asked: string[] = [];
    const opened = await openPages('https://example.org', async (address: RequestInfo | URL, init?: RequestInit) => {
      asked.push(`${address} ${new Headers(init?.headers).get('sec-ch-ua-mobile')}`);
      return new Response('');
    });

    expect(new Set(asked).size).toBe(PAGES.length * LAYOUTS.length);
    expect(asked).toContain('https://example.org/fr-FR ?1');
    expect(opened.every(({ status }) => status === 200)).toBe(true);
  });

  it('goes on past a page that does not answer', async () => {
    const opened = await openPages('https://example.org', async (address: RequestInfo | URL) => {
      if (String(address).endsWith(`org${PAGES[0]}`)) throw new Error('unreachable');
      return new Response('');
    });

    expect(opened).toHaveLength(PAGES.length * LAYOUTS.length);
    expect(opened.filter(({ status }) => status === 0)).toHaveLength(LAYOUTS.length);
  });

  it('opens the latest review', () => {
    expect(PAGES.filter((page) => page.endsWith(`-${LATEST_YEAR_REVIEW}`))).toHaveLength(2);
  });
});

const SHARED = '"Netlify Durable"; hit; ttl=800, "Netlify Edge"; fwd=miss; fwd-status=200; stored';
const MADE = '"Netlify Durable"; fwd=stale; ttl=-12; stored, "Netlify Edge"; fwd=miss; fwd-status=200; stored';
const NEAREST = '"Netlify Edge"; hit; ttl=800';
const ALL = PAGES.length * LAYOUTS.length;

/** A site that gives these cache statuses to each page in turn, the last one for good. */
const siteSaying = (...statuses: string[]) => {
  const asked = new Map<string, number>();
  const waited: number[] = [];

  return {
    waited,
    requests: () => [...asked.values()].reduce((sum, times) => sum + times, 0),
    options: {
      waiting: async (ms: number) => void waited.push(ms),
      fetching: async (address: RequestInfo | URL, init?: RequestInit) => {
        const key = `${address} ${new Headers(init?.headers).get('sec-ch-ua-mobile')}`;
        const times = asked.get(key) ?? 0;
        asked.set(key, times + 1);

        return new Response('', { headers: { 'cache-status': statuses[Math.min(times, statuses.length - 1)] ?? '' } });
      },
    },
  };
};

describe('keeping the main pages', () => {
  it('tells the shared copy from the nearest one and from none', () => {
    expect([SHARED, NEAREST, MADE, null].map(copyOf)).toEqual(['shared', 'nearest', 'none', 'none']);
    expect(copyOf('"Netlify Durable"; hit; ttl=-25725, "Netlify Edge"; fwd=miss')).toBe('shared');
  });

  it('asks once more after a wait, and stops when every copy is there', async () => {
    const site = siteSaying(MADE, SHARED);
    const { kept, left } = await keepPages('https://example.org', site.options);

    expect([kept.length, left.length]).toEqual([ALL, 0]);
    expect(site.requests()).toBe(ALL * 2);
    expect(site.waited).toEqual(WAITS_MS.slice(0, 1));
  });

  it('does not take the first answer for proof', async () => {
    const site = siteSaying(SHARED, MADE, SHARED);
    await keepPages('https://example.org', site.options);

    expect(site.waited).toEqual(WAITS_MS.slice(0, 2));
  });

  it('goes on while only the nearest copy is seen', async () => {
    const site = siteSaying(MADE, NEAREST, SHARED);
    const { kept } = await keepPages('https://example.org', site.options);

    expect(kept).toHaveLength(ALL);
    expect(site.waited).toEqual(WAITS_MS.slice(0, 2));
  });

  it('gives up after the last wait and names what is missing', async () => {
    const site = siteSaying(MADE);
    const result = await keepPages('https://example.org', site.options);
    const said = reportKept(result);

    expect(result.left).toHaveLength(ALL);
    expect(site.waited).toEqual(WAITS_MS);
    expect(said).toContain(`0 of ${ALL} are kept`);
    expect(said.match(/^NOT KEPT, last answered from no copy: .*$/gm)).toHaveLength(ALL);
    expect(said).toContain('/fr-FR (mobile: ?1)');
  });

  it('does not fail a deploy when the site does not answer', async () => {
    const { left } = await keepPages('https://example.org', {
      waiting: async () => {},
      fetching: async () => {
        throw new Error('unreachable');
      },
    });

    expect(left.every(({ failed }) => failed?.includes('unreachable'))).toBe(true);
  });
});
