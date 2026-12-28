// Where to look for a publisher that posts under a bsky.social handle, which
// carries no address of its own. A site named here is believed only once the
// pages read from it name the publisher; see gatherEvidence.
//
// A desk inside a larger title is deliberately absent: crediting it with its
// parent's account would mention an outlet the ranking did not rank.
export const PUBLISHER_WEBSITES: Record<string, string> = {
  'artefr.bsky.social': 'arte.tv',
  'cafepedagogique.bsky.social': 'cafepedagogique.net',
  'courrierinter.bsky.social': 'courrierinternational.com',
  'histoires-crepues.bsky.social': 'histoirescrepues.fr',
  'journalfakir.bsky.social': 'fakirpresse.info',
  'ladeferlante.bsky.social': 'revueladeferlante.fr',
  'lemediatv.bsky.social': 'lemediatv.fr',
  'lesnnews.bsky.social': 'lesnouvellesnews.fr',
  'rue89bordeaux.bsky.social': 'rue89bordeaux.com',
  'socialter.bsky.social': 'socialter.fr',
  'streetpress.bsky.social': 'streetpress.com',
  'telerama.bsky.social': 'telerama.fr',
};
