/**
 * The most a placeholder may stray from its picture, averaged over every
 * colour channel of every pixel, on a scale of 0 to 255.
 *
 * A placeholder is a few hundred bytes standing in for a picture that has
 * not arrived, so it is allowed to be coarse; what it is not allowed to be
 * is a different colour from what replaces it, which reads as the page
 * changing its mind. Twelve passes what the chosen encoding measures and
 * turns away an encoding that has lost the picture.
 */
export const BLUR_FLOOR = 12;

/** How far two readings of the same picture stand apart, per colour channel. */
export const meanChannelError = (ref: Uint8Array, seen: Uint8Array): number => {
  if (ref.length !== seen.length) {
    throw new Error(`readings of ${ref.length} and ${seen.length} cannot be compared`);
  }

  let apart = 0;

  for (let at = 0; at < ref.length; at += 1) apart += Math.abs((ref[at] ?? 0) - (seen[at] ?? 0));

  return apart / ref.length;
};

/** Whether a placeholder stays close enough to the picture to stand for it. */
export const withinFloor = (error: number): boolean => error < BLUR_FLOOR;

/** The address a card reads the placeholder from, bytes and all. */
export const blurDataUri = (bytes: Uint8Array): string =>
  `data:image/webp;base64,${Buffer.from(bytes).toString('base64')}`;
