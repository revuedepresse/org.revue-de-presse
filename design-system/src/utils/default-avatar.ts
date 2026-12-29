/**
 * The face shown where an outlet has none, or where the one it had has
 * stopped answering.
 *
 * It is the shape the source itself falls back to — a figure on a plain
 * disc — so a card missing a picture still reads as a card rather than as
 * a fault. It is drawn here rather than fetched: a stand-in that depends
 * on a request can fail the same way as the picture it stands in for.
 */
const DRAWING =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">'
  + '<circle cx="24" cy="24" r="24" fill="#8f9aa6"/>'
  + '<circle cx="24" cy="19" r="8" fill="#fff"/>'
  + '<path d="M9 43a15 15 0 0 1 30 0z" fill="#fff"/>'
  + '</svg>';

export const DEFAULT_AVATAR = `data:image/svg+xml,${encodeURIComponent(DRAWING)}`;

/**
 * Puts the drawn figure in place of a picture that did not arrive.
 *
 * Bound as a handler rather than written as an `onerror` attribute: the site
 * forbids inline event handlers, so an attribute is refused by the browser
 * and the broken-picture mark stays. The handler is cleared by swapping the
 * address only once, so a figure that somehow failed cannot ask again.
 */
export const showDefaultFace = (event: Event): void => {
  const picture = event.target as HTMLImageElement | null;

  if (picture === null || picture.src === DEFAULT_AVATAR) return;

  picture.src = DEFAULT_AVATAR;
};
