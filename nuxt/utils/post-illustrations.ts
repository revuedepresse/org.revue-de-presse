import type { BlueskyPost } from '@design-system/components/BlueskyPostCard.vue';
import { keptAt, type PostMedia } from './post-media';

/**
 * The pictures recorded with a post, named the way the card asks for them.
 *
 * `base` is where our own copies are served from. Empty, the card reads the
 * addresses the API gave us, which answer today and are nobody's promise;
 * given a base, it reads the copies we keep.
 */
export const illustrationsOf = (
  pictures: PostMedia[] | undefined,
  base?: string,
): BlueskyPost['illustrations'] => {
  if (pictures === undefined || pictures.length === 0) return undefined;

  const readAt = (address: string): string => {
    const kept = base === undefined || base === '' ? undefined : keptAt(address);

    return kept === undefined ? address : `${base}/${kept}`;
  };

  return pictures.map(({ thumb, full, alt, kind, blur, width, height }) => ({
    src: readAt(thumb),
    full: readAt(full),
    alt,
    kind,
    blur,
    width,
    height,
  }));
};

/** What a card is told about a post's pictures. */
export const picturesOnCard = (
  pictures: PostMedia[] | undefined,
  base?: string,
): Pick<BlueskyPost, 'hasMedia' | 'illustrations'> => {
  const illustrations = illustrationsOf(pictures, base);

  return illustrations === undefined ? { hasMedia: false } : { hasMedia: true, illustrations };
};
