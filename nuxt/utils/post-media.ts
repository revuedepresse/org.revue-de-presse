/** A picture a post carries, with the shape that lets a card reserve its room. */
export type PostMedia = {
  thumb: string;
  full: string;
  alt: string;
  width: number;
  height: number;
};

/** The record address the API answers to, read out of the address a reader follows. */
export const atUriOf = (url: string): string | undefined => {
  const said = /^https:\/\/bsky\.app\/profile\/([^/]+)\/post\/([^/?#]+)$/.exec(url);

  return said === null ? undefined : `at://${said[1]}/app.bsky.feed.post/${said[2]}`;
};

type Seen = { thumb?: unknown; fullsize?: unknown; alt?: unknown; aspectRatio?: unknown };

const pictured = (image: Seen): PostMedia | undefined => {
  const shape = image.aspectRatio as { width?: unknown; height?: unknown } | undefined;

  // No shape, no record: a card that guesses a height is the fault being
  // fixed, so a picture that cannot reserve its room is left out.
  if (
    typeof image.thumb !== 'string' ||
    typeof image.fullsize !== 'string' ||
    typeof shape?.width !== 'number' ||
    typeof shape.height !== 'number' ||
    shape.width <= 0 ||
    shape.height <= 0
  ) {
    return undefined;
  }

  return {
    thumb: image.thumb,
    full: image.fullsize,
    alt: typeof image.alt === 'string' ? image.alt : '',
    width: shape.width,
    height: shape.height,
  };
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
  const said = /\/img\/feed_(thumbnail|fullsize)\/plain\/(did:[^/]+)\/([^/@?]+)$/.exec(url);

  return said === null ? undefined : `${said[1]}/${said[2]}/${said[3]}.jpeg`;
};
