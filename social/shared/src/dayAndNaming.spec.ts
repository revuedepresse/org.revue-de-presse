import { describe, expect, it } from 'vitest';

import { fileBaseFor } from './sidecar.ts';
import { TIME_ZONE, yesterdayIn, zoneForPublisherList } from './publisherLocale.ts';

describe('fileBaseFor', () => {
  it('leaves the default list unsuffixed, and names the others', () => {
    expect(fileBaseFor('2026-12-28', 'fr')).toBe('2026-12-28');
    expect(fileBaseFor('2026-12-28', 'us')).toBe('2026-12-28-us');
    expect(fileBaseFor('2026-12-28', 'coop-medias')).toBe('2026-12-28-coop-medias');
  });

  it('lets a variant rename the whole set, for every list', () => {
    expect(fileBaseFor('2026-12-28', 'fr', 'take2')).toBe('2026-12-28-take2');
    expect(fileBaseFor('2026-12-28', 'us', 'take2')).toBe('2026-12-28-take2');
  });

  it('treats an empty variant as none, so a blank setting renames nothing', () => {
    expect(fileBaseFor('2026-12-28', 'us', '')).toBe('2026-12-28-us');
  });
});

describe('zoneForPublisherList', () => {
  it('counts each list in its readers own zone', () => {
    expect(zoneForPublisherList('fr')).toBe(TIME_ZONE['fr-FR']);
    expect(zoneForPublisherList('coop-medias')).toBe(TIME_ZONE['fr-FR']);
    expect(zoneForPublisherList('us')).toBe(TIME_ZONE['en-US']);
  });
});

describe('yesterdayIn', () => {
  it('gives the day before, in that zone', () => {
    const noon = new Date('2026-12-29T12:00:00Z');
    expect(yesterdayIn('Europe/Paris', noon)).toBe('2026-12-28');
    expect(yesterdayIn('America/New_York', noon)).toBe('2026-12-28');
  });

  it('parts the two zones in the small hours, which is the case that bites', () => {
    // 01:30 in Paris on the 29th is still 19:30 on the 28th in New York.
    const earlyInParis = new Date('2026-12-29T00:30:00Z');
    expect(yesterdayIn('Europe/Paris', earlyInParis)).toBe('2026-12-28');
    expect(yesterdayIn('America/New_York', earlyInParis)).toBe('2026-12-27');
  });

  it('steps one calendar day across a daylight-saving change, not 24 hours', () => {
    // The day after the EU springs forward; that local day is 23 hours long.
    const afterSpringForward = new Date('2026-03-30T10:00:00Z');
    expect(yesterdayIn('Europe/Paris', afterSpringForward)).toBe('2026-03-29');
  });
});
