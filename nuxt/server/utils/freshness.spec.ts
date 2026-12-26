import { describe, expect, it } from 'vitest';
import { cacheControlFor, CLOSED_DAY_MAX_AGE, OPEN_DAY_MAX_AGE } from './freshness';

const NOW = Date.parse('2026-12-25T18:00:00.000Z');

describe('a day that cannot change again is cached like it', () => {
  it('caches a settled day for a long time', () => {
    expect(cacheControlFor('2026-12-20', NOW)).toBe(
      `public, max-age=${CLOSED_DAY_MAX_AGE}, s-maxage=${CLOSED_DAY_MAX_AGE}`,
    );
  });

  it('keeps today short, because it is still moving', () => {
    expect(cacheControlFor('2026-12-25', NOW)).toBe(
      `public, max-age=${OPEN_DAY_MAX_AGE}, s-maxage=${OPEN_DAY_MAX_AGE}`,
    );
  });

  it('treats a day that closed less than an hour ago as still open', () => {
    expect(cacheControlFor('2026-12-24', Date.parse('2026-12-25T00:30:00.000Z'))).toContain(
      `max-age=${OPEN_DAY_MAX_AGE}`,
    );
  });
});
