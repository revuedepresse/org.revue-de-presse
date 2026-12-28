import type {
  LegacyPublisherListId,
  PublisherListId,
} from '@revue-de-presse/addresses/publisher-lists';

export type { Highlight } from '@revue-de-presse/social-shared/revueDePresseClient';

// The lists this publisher posts to, narrowed from the site's own vocabulary.
export type PublisherList = Extract<
  PublisherListId | LegacyPublisherListId,
  'fr' | 'coop-medias' | 'us'
>;

export const PUBLISHER_LISTS: readonly PublisherList[] = ['fr', 'coop-medias', 'us'];
