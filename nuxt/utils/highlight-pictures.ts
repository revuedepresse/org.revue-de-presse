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
};

// A picture is fetched, never run: what this refuses is a scheme that
// executes, such as javascript: or data:. A plain http address is left to
// the browser, which refuses it on a secure page of its own accord.
const SERVED_FROM = /^https?:\/\/[\w.-]+(:\d+)?\/[\w./:@+-]*$/;

const shapeOf = (picture: ServedPicture): { width?: number; height?: number } => {
  const { width, height } = picture;

  return typeof width === 'number' && typeof height === 'number' && width > 0 && height > 0
    ? { width, height }
    : {};
};

const pictureOf = (picture: ServedPicture): CardPicture | undefined => {
  const { thumb, full, alt, kind } = picture;

  if (typeof thumb !== 'string' || !SERVED_FROM.test(thumb)) return undefined;

  return {
    src: thumb,
    full: typeof full === 'string' && SERVED_FROM.test(full) ? full : thumb,
    alt: typeof alt === 'string' ? alt : '',
    kind: kind === 'link' ? 'link' : 'picture',
    ...shapeOf(picture),
  };
};

export const illustrationsOfStatus = (
  item: { illustrations?: ServedPicture[] },
): CardPicture[] | undefined => {
  const { illustrations } = item;

  if (!Array.isArray(illustrations) || illustrations.length === 0) return undefined;

  const shown = illustrations
    .map((picture) => pictureOf(picture as ServedPicture))
    .filter((picture): picture is CardPicture => picture !== undefined);

  return shown.length === 0 ? undefined : shown;
};
