import { describe, expect, it } from 'vitest';
import { publishedLists } from '@revue-de-presse/addresses';
import { FEED_SOURCES } from './feeds';

describe('nothing exposes the US edition while its flag is off', () => {
  const visible = (enabled: boolean) =>
    FEED_SOURCES.filter((feed) => publishedLists(enabled).some((list) => list.id === feed.list)).map((f) => f.path);

  it('offers no US feed', () => {
    expect(visible(false)).not.toContain('/feed-us.xml');
  });

  it('still offers the French feeds', () => {
    expect(visible(false)).toContain('/feed.xml');
    expect(visible(false)).toHaveLength(3);
  });

  it('offers the US feed once the flag is on', () => {
    expect(visible(true)).toContain('/feed-us.xml');
  });
});
