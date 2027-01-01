import { describe, expect, it } from 'vitest';
import { LATEST_YEAR_REVIEW } from '../utils/year-reviews';
import { LAYOUTS, PAGES, openPages } from './plugins/open-pages/open-pages.js';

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
