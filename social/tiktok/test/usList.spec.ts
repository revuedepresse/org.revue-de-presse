import { describe, expect, it } from 'vitest';
import { PUBLISHER_LISTS as BLUESKY_LISTS } from '../../bluesky/src/types.ts';
import { PUBLISHER_LISTS as LINKEDIN_LISTS } from '../../linkedin/src/types.ts';

// Each publisher checks an incoming list name against its own catalogue before
// anything else. A list the site publishes but a publisher does not know is
// refused at that boundary, which reads as a configuration error rather than a
// missing edition -- so the catalogues are asserted here, together.
describe('every publisher knows the lists the site publishes', () => {
  it('admits the US list alongside the French ones', () => {
    for (const lists of [BLUESKY_LISTS, LINKEDIN_LISTS]) {
      expect(lists).toContain('us-media');
      expect(lists).toContain('fr');
      expect(lists).toContain('coop-medias');
    }
  });
});
