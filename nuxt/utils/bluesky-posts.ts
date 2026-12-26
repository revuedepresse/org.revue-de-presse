// Where a record came from: the AT-URI the collector stored, as the address a
// reader can open.
const POST_URI = /^at:\/\/([A-Za-z0-9._:%-]+)\/app\.bsky\.feed\.post\/([A-Za-z0-9._~-]+)$/;

export function bskyPostUrl(uri: string | undefined): string | undefined {
  const parts = POST_URI.exec(uri ?? '');
  if (!parts) return undefined;
  const [, authority, rkey] = parts;
  return `https://bsky.app/profile/${authority}/post/${rkey}`;
}
