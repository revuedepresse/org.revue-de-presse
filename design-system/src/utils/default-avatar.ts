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
 * What an `<img>` does when its address does not answer.
 *
 * Written as an attribute, not a bound handler: these pages are rendered
 * on the server, so the browser meets a dead address and draws its own
 * broken-picture mark long before any of our code is running. `onerror` is
 * cleared first so a default that somehow failed could not ask again for
 * ever.
 */
export const fallBackToDefault = `this.onerror=null;this.src='${DEFAULT_AVATAR}'`;
