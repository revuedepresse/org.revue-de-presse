export * from '@revue-de-presse/addresses/publisher-lists';

import {
  PUBLISHER_LISTS,
  type PublisherListId,
} from '@revue-de-presse/addresses/publisher-lists';

// The review used to rename the lists for its own filters. It no longer
// does: one name per list, the site's.
export const reviewLabelOf = (list: PublisherListId): string =>
  PUBLISHER_LISTS.find((entry) => entry.id === list)!.label;

// What the API calls this list, and so how the generated year-review
// artifacts name the files and the entries inside them.
export const apiIdOf = (list: PublisherListId): string =>
  PUBLISHER_LISTS.find((entry) => entry.id === list)!.apiId;
