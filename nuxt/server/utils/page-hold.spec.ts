import { describe, expect, it } from 'vitest';
import { pageHoldFor } from './page-hold';

const EVENING = Date.parse('2026-12-31T18:00:00.000Z');
const settled = { day: '2026-12-30', complete: true };
const hold = (over: Partial<Parameters<typeof pageHoldFor>[0]> = {}, now = EVENING) =>
  pageHoldFor({ path: '/fr-FR', status: 200, reading: settled, ...over }, now);

describe('how long the edge keeps a page', () => {
  it('refreshes a settled day every quarter of an hour, and answers with it until midnight', () => {
    expect(hold()).toBe('public, durable, s-maxage=900, stale-while-revalidate=20700');
  });

  it('never keeps a page past midnight', () => {
    expect(hold({}, Date.parse('2026-12-31T23:55:00.000Z'))).toBe(
      'public, durable, s-maxage=300, stale-while-revalidate=0',
    );
  });

  it('does not answer with an old ranking of a day still being measured', () => {
    expect(hold({ reading: { day: '2026-12-31', complete: true } })).toContain('stale-while-revalidate=0');
  });

  it('keeps a page that shows no day', () => {
    expect(hold({ path: '/fr-FR/mentions-legales', reading: undefined })).toContain('s-maxage=900');
  });

  it('keeps no page that could not show its posts', () => {
    expect(hold({ reading: { ...settled, complete: false } })).toBeUndefined();
  });

  it('keeps no error and no redirect', () => {
    for (const status of [302, 404, 500]) expect(hold({ status })).toBeUndefined();
  });

  it('keeps no live page, no studio and no sign-in answer', () => {
    for (const path of ['/fr-FR/en-direct', '/en-direct', '/fr-FR/en-direct/coop-medias', '/en-US/live?x=1', '/studio/tiktok', '/bluesky-callback?code=a']) {
      expect(hold({ path, reading: undefined }), path).toBeUndefined();
    }
  });
});
