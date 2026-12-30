import type { PublicationRecord } from './topic-publications';
import type { PublisherListId } from '@revue-de-presse/addresses';


/**
 * The one reading that merges two feeds. Named rather than derived: the lists
 * carry no count of what they draw on, and asking which list a bare address
 * means answers a different question than how many feeds it ranks.
 */
const TWO_FEED_LISTS: readonly string[] = [
  'presse-francaise-et-medias-societaires-coop-medias',
];

const countsTwoFeeds = (list: PublisherListId): boolean =>
  TWO_FEED_LISTS.includes(list);

/** How many of the leading publications are weighed against each other. */
export const LEADING_CONSIDERED = 3;

/** The longest an excerpt may run before it is cut at a word. */
export const EXCERPT_LIMIT = 120;

/**
 * The publication a view is named after.
 *
 * A reading that counts one feed is already ranked by that feed, so its head
 * is the answer. A reading that counts two cannot be: position there reflects
 * neither feed on its own, so the leading few are weighed by how far each was
 * carried, and ties fall back to position so one view is named one way.
 */
export const leadingPublicationOf = (
  posts: readonly PublicationRecord[],
  { list }: { list: PublisherListId },
): PublicationRecord | undefined => {
  if (posts.length === 0) return undefined;
  if (!countsTwoFeeds(list)) return posts[0];

  return posts
    .slice(0, LEADING_CONSIDERED)
    .reduce((carried, post) => (post.reposts > carried.reposts ? post : carried));
};

/** The post's own words, on one line, short enough to survive a title. */
export const excerptOf = (post: PublicationRecord): string => {
  const line = post.text.replace(/\s+/g, ' ').trim();
  if (line.length <= EXCERPT_LIMIT) return line;

  const cut = line.slice(0, EXCERPT_LIMIT - 1);
  const atWord = cut.slice(0, cut.lastIndexOf(' '));

  return `${(atWord.length > 0 ? atWord : cut).replace(/[\s,;:.–—-]+$/, '')}…`;
};
