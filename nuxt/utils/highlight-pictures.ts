/**
 * The pictures a highlight carries, named the way the card asks for them.
 *
 * The API states the small picture as `thumb`; the card calls it `src`, and
 * keeps `full` for the one it opens. Only the small one is ever fetched to
 * draw a card.
 */
export type ServedPicture = {
  thumb?: unknown;
  full?: unknown;
  alt?: unknown;
  kind?: unknown;
  width?: unknown;
  height?: unknown;
};

export type CardPicture = {
  src: string;
  full: string;
  alt: string;
  kind: 'picture' | 'link';
  width?: number;
  height?: number;
  srcset?: string;
};

const CDN = 'https://cdn.bsky.app';
const VIDEO = 'https://video.bsky.app';
const PLAIN_ADDRESS = /^https?:\/\/[\w.-]+(:\d+)?\/[\w./:@+-]*$/;

const originOf = (address: string): string | undefined =>
  URL.canParse(address) ? new URL(address).origin : undefined;

/** Whether a picture is served by the network, or from our own copies. */
const isServed = (address: unknown, ownCopies: string): address is string => {
  if (typeof address !== 'string' || !PLAIN_ADDRESS.test(address)) return false;

  return [CDN, VIDEO, originOf(ownCopies)].includes(originOf(address));
};

const shapeOf = (picture: ServedPicture): { width?: number; height?: number } => {
  const { width, height } = picture;

  return typeof width === 'number' && typeof height === 'number' && width > 0 && height > 0
    ? { width, height }
    : {};
};

const isResizable = (address: string): boolean =>
  address.startsWith(`${CDN}/img/feed_thumbnail/`) ||
  (address.startsWith(`${VIDEO}/watch/`) && address.endsWith('/thumbnail.jpg'));

const WIDTHS = [400, 500, 600, 700, 800];
const ENCODED = 'fm=avif&q=50';

/** Smaller copies of a picture, made by the host's image service. */
export const resizedCopies = (address: string): string | undefined =>
  isResizable(address)
    ? [
        ...WIDTHS.map((width) => `/.netlify/images?url=${encodeURIComponent(address)}&w=${width}&${ENCODED} ${width}w`),
        `${address} 1000w`,
      ].join(', ')
    : undefined;

const pictureOf = (picture: ServedPicture, ownCopies: string, resizes: boolean): CardPicture | undefined => {
  const { thumb, full, alt, kind } = picture;

  if (!isServed(thumb, ownCopies)) return undefined;

  const srcset = resizes ? resizedCopies(thumb) : undefined;

  return {
    src: thumb,
    full: isServed(full, ownCopies) ? full : thumb,
    alt: typeof alt === 'string' ? alt : '',
    kind: kind === 'link' ? 'link' : 'picture',
    ...shapeOf(picture),
    ...(srcset ? { srcset } : {}),
  };
};

export const illustrationsOfStatus = (
  item: { illustrations?: unknown },
  ownCopies = '',
  resizes = false,
): CardPicture[] | undefined => {
  const { illustrations } = item;

  if (!Array.isArray(illustrations) || illustrations.length === 0) return undefined;

  const shown = illustrations
    .map((picture) => pictureOf(picture as ServedPicture, ownCopies, resizes))
    .filter((picture): picture is CardPicture => picture !== undefined);

  return shown.length === 0 ? undefined : shown;
};
