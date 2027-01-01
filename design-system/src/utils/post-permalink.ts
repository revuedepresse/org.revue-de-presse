// Where a post's timestamp sends a reader.

import { blueskyProfile } from './bluesky';
import { httpAddress } from './http-address';

const BSKY = blueskyProfile('');

// A page of our own, named from the root, is as good as an address.
const leadsSomewhere = (url: string): boolean =>
  /^\/(?![/\\])/.test(url) || httpAddress(url) !== undefined;

/**
 * The post's address written with the publisher's handle where we hold one,
 * the publisher's page when there is no post address a
 * reader can be sent to.
 */
export const postPermalink = (
  publicationUrl: string | undefined,
  handle: string | undefined,
): string => {
  if (publicationUrl === undefined || !leadsSomewhere(publicationUrl)) return `${BSKY}${handle ?? ''}`;
  if (!handle) return publicationUrl;
  if (!publicationUrl.startsWith(BSKY)) return publicationUrl;

  const rest = publicationUrl.slice(BSKY.length);
  const cut = rest.indexOf('/');
  if (cut < 0) return publicationUrl;

  const named = rest.slice(0, cut);
  return named.startsWith('did:') ? `${BSKY}${handle}${rest.slice(cut)}` : publicationUrl;
};
