import { describe, expect, it } from 'vitest';

import { PUBLISHER_LISTS, reviewLabelOf } from './publisher-lists';

describe('what the review calls each list', () => {
  // The review renamed its filters once and no longer does: a list has one
  // name, the site's, wherever a reader meets it.
  it('names each list as the rest of the site names it', () => {
    for (const list of PUBLISHER_LISTS) {
      expect(reviewLabelOf(list.id), list.id).toBe(list.label);
    }
  });
});
