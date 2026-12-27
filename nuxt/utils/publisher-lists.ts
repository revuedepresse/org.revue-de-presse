export * from '@revue-de-presse/addresses/publisher-lists';
// What the review calls each list. The rest of the site keeps the labels
// above: a daily page and a newsletter name a selection of publishers, the
// review names two kinds of press.
const REVIEW_LABELS: Record<PublisherListId, string> = {
  fr: 'Presse établie',
  'coop-medias': 'Coop-médias',
  'fr-coop-medias': 'Les deux',
};
export const reviewLabelOf = (list: PublisherListId): string => REVIEW_LABELS[list];
// The review used to rename the lists for its own filters. It no longer
// does: one name per list, the site's.
export const reviewLabelOf = (list: PublisherListId): string =>
  PUBLISHER_LISTS.find((entry) => entry.id === list)!.label;


