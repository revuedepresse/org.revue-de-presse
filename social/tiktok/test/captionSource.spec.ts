import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const publisher = readFileSync(
  fileURLToPath(new URL('../bin/post-daily-top10.ts', import.meta.url)),
  'utf8',
);

describe('the publisher captions the video it rendered', () => {
  it('builds the caption from the publications the capture photographed', () => {
    expect(publisher).toMatch(/buildCaption\(\s*column\.publications/);
  });

  it('hands buildCaption nothing it fetched', () => {
    const call = publisher.slice(publisher.indexOf('buildCaption('));

    expect(call.slice(0, call.indexOf(');'))).not.toMatch(/fetchTop|highlights|ranked/);
  });

  it('refuses to render a capture the day is not ranked that way', () => {
    expect(publisher).toContain('assertRankingAgrees(');
    expect(publisher.indexOf('assertRankingAgrees(')).toBeLessThan(
      publisher.indexOf('await renderPan('),
    );
  });

  it('asks the API for the page size the site builds its page from', () => {
    expect(publisher).toMatch(/fetchTop\(date, \{ list, limit: PAGE_ITEMS_PER_PAGE \}\)/);
  });
});
