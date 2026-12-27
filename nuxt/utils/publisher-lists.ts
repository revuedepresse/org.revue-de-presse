export * from '@revue-de-presse/addresses/publisher-lists';
// What the review calls each list. The rest of the site keeps the labels
// above: a daily page and a newsletter name a selection of publishers, the
// review names two kinds of press.
const REVIEW_LABELS: Record<PublisherListId, string> = {
  fr: 'Presse établie',
  'coop-medias': 'Sociétaires de Coop-médias',
  'fr-coop-medias': 'Presse établie + Sociétaires de Coop-médias',
};
export const reviewLabelOf = (list: PublisherListId): string => REVIEW_LABELS[list];


