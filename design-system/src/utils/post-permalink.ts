// Where a post's timestamp sends a reader.

const BSKY = 'https://bsky.app/profile/';

/**
 * The post's address written with the publisher's handle where we hold one,
 * the publisher's page when there is no post address at all.
 */
export const postPermalink = (
  publicationUrl: string | undefined,
  handle: string | undefined,
): string => {
  if (publicationUrl === undefined) return `${BSKY}${handle ?? ''}`;
  if (!handle) return publicationUrl;
  if (!publicationUrl.startsWith(BSKY)) return publicationUrl;

  const rest = publicationUrl.slice(BSKY.length);
  const cut = rest.indexOf('/');
  if (cut < 0) return publicationUrl;

  const named = rest.slice(0, cut);
  return named.startsWith('did:') ? `${BSKY}${handle}${rest.slice(cut)}` : publicationUrl;
};
