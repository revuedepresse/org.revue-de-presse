import { PICTURE_HOST, pathOnHost } from '@revue-de-presse/addresses/bluesky-hosts';

/**
 * A picture a post shows.
 *
 * `kind` separates a picture the post published from the one a link card
 * previews: the first is the post's own and is shown at its own shape, the
 * second belongs to the card and is shown in the card's.
 *
 * The proportions are optional because the API does not always state them —
 * never for a link card's picture, and not for every published one either.
 * Stated, a card reserves exactly the right room; unstated, it reserves a
 * box of its own and fits the picture inside. Dropping those pictures, which
 * is what happened before, hid about five in six of the pictures this asset
 * could show.
 */
export type PostMedia = {
  thumb: string;
  full: string;
  alt: string;
  kind: 'picture' | 'link';
  // A few hundred bytes of the picture itself, blurred and carried inline,
  // for the card to paint on the box while the picture is still arriving.
  // Absent until the stand-ins are made, and for a picture whose stand-in
  // strayed too far from it to stand for it.
  blur?: string;
  width?: number;
  height?: number;
};

/** The record address the API answers to, read out of the address a reader follows. */
export const atUriOf = (url: string): string | undefined => {
  const said = /^https:\/\/bsky\.app\/profile\/([^/]+)\/post\/([^/?#]+)$/.exec(url);

  return said === null ? undefined : `at://${said[1]}/app.bsky.feed.post/${said[2]}`;
};

type Seen = { thumb?: unknown; fullsize?: unknown; alt?: unknown; aspectRatio?: unknown };

const shapeOf = (image: Seen): { width?: number; height?: number } => {
  const shape = image.aspectRatio as { width?: unknown; height?: unknown } | undefined;

  if (
    typeof shape?.width !== 'number' ||
    typeof shape.height !== 'number' ||
    shape.width <= 0 ||
    shape.height <= 0
  ) {
    return {};
  }

  return { width: shape.width, height: shape.height };
};

const pictured = (image: Seen): PostMedia | undefined => {
  if (typeof image.thumb !== 'string' || typeof image.fullsize !== 'string') return undefined;

  return {
    thumb: image.thumb,
    full: image.fullsize,
    alt: typeof image.alt === 'string' ? image.alt : '',
    kind: 'picture',
    ...shapeOf(image),
  };
};

/**
 * The picture a link card previews. There is one size of it and no alt: the
 * card's own title and address say what it points at, so the picture is
 * decoration beside them rather than something to describe twice.
 */
const previewed = (embed: Record<string, unknown>): PostMedia | undefined => {
  const external = embed.external as { thumb?: unknown } | undefined;

  if (typeof external?.thumb !== 'string') return undefined;

  return { thumb: external.thumb, full: external.thumb, alt: '', kind: 'link' };
};

/**
 * The pictures a post carries, reached whether it carries them itself or
 * alongside a post it quotes.
 */
export const mediaOf = (post: unknown): PostMedia[] => {
  const embed = (post as { embed?: Record<string, unknown> } | undefined)?.embed;

  if (embed === undefined) return [];

  const held =
    embed.$type === 'app.bsky.embed.recordWithMedia#view'
      ? (embed.media as Record<string, unknown> | undefined)
      : embed;

  if (String(held?.$type ?? '').startsWith('app.bsky.embed.external')) {
    const preview = previewed(held as Record<string, unknown>);

    return preview === undefined ? [] : [preview];
  }

  const images = held?.images;

  if (!Array.isArray(images)) return [];

  return images
    .map((image) => pictured(image as Seen))
    .filter((one): one is PostMedia => one !== undefined);
};

/** Newest first, so a run stopped early has already done the latest year. */
export const newestFirst = <T extends { at: string }>(posts: T[]): T[] =>
  [...posts].toSorted((a, b) => b.at.localeCompare(a.at));

/**
 * Where a picture from the CDN is kept once mirrored: the size asked for,
 * the account that published it, then the content's own name. The two
 * sizes of one picture share a content name and differ only by the size,
 * so the size has to be part of the path or one would be filed over the
 * other. The CDN serves these variants as JPEG and states no extension of
 * its own.
 */
export const keptAt = (url: string): string | undefined => {
  const said = /^\/img\/feed_(thumbnail|fullsize)\/plain\/(did:[^/]+)\/([^/@?]+)$/.exec(
    pathOnHost(PICTURE_HOST, url) ?? '',
  );

  return said === null ? undefined : `${said[1]}/${said[2]}/${said[3]}.jpeg`;
};

/** Well past what the CDN serves at either size. */
export const MOST_PICTURE_BYTES = 10 * 1024 * 1024;

/** An answer that arrived and is not a picture to keep. */
export class PictureRefused extends Error {}

type Fetching = (address: string, init?: RequestInit) => Promise<Response>;

/**
 * The bytes of one picture, from the address itself and nowhere it leads.
 * The CDN chooses a format of its own unless the address names one.
 */
export const pictureAt = async (
  address: string,
  headers: Record<string, string>,
  fetching: Fetching = fetch,
): Promise<Uint8Array> => {
  const said = await fetching(`${address}@jpeg`, { headers, redirect: 'error' });
  if (!said.ok) throw new PictureRefused(`answered ${said.status}`);

  const type = said.headers.get('content-type')?.split(';')[0]?.trim();
  if (type !== 'image/jpeg') throw new PictureRefused(`answered ${type ?? 'no type'}`);

  const parts: Uint8Array[] = [];
  let read = 0;
  const reader = said.body?.getReader();
  while (reader !== undefined) {
    const { done, value } = await reader.read();
    if (done) break;
    read += value.length;
    if (read > MOST_PICTURE_BYTES) {
      await reader.cancel();
      throw new PictureRefused('answered more than a picture');
    }
    parts.push(value);
  }

  return Buffer.concat(parts);
};
