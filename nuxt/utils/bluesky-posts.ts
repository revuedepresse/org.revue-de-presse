import { PICTURE_HOST, blueskyProfileUrl, pathOnHost, smallAvatar } from '@revue-de-presse/addresses/bluesky-hosts';

// Where a record came from: the AT-URI the collector stored, as the address a
// reader can open.
const POST_URI = /^at:\/\/([A-Za-z0-9._:%-]+)\/app\.bsky\.feed\.post\/([A-Za-z0-9._~-]+)$/;

export function bskyPostUrl(uri: string | undefined): string | undefined {
  const parts = POST_URI.exec(uri ?? '');
  if (!parts) return undefined;
  const [, authority, rkey] = parts;
  return `${blueskyProfileUrl(authority ?? '')}/post/${rkey}`;
}

// The avatar the collector stored, as the small copy: the full one is ~1000px
// and up to 300 KB, where a mark on a map needs 150px. The same routing the
// feed does, by the same two paths on the CDN.
export function avatarThumbnail(url: string | undefined): string | undefined {
  if (!url) return undefined;
  if (!/^https:\/\//.test(url)) return undefined;
  const path = pathOnHost(PICTURE_HOST, url);
  if (path !== undefined && !/\/img\/avatar(_thumbnail)?\//.test(path)) {
    return undefined;
  }
  return smallAvatar(url);
}
