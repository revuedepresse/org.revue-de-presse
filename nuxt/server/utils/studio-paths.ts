const ID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';

// What a browser may ask the API through us. Opening a session and connecting
// TikTok are missing on purpose: only our own callbacks may do that.
const OPEN: readonly [string, RegExp][] = [
  ['GET', /^account$/],
  ['GET', /^posts$/],
  ['GET', new RegExp(`^renders/(?:latest|${ID})$`)],
  ['POST', /^renders$/],
  ['GET', /^tiktok\/creator$/],
  ['DELETE', /^tiktok\/connection$/],
  ['GET', new RegExp(`^publications(?:/${ID})?$`)],
  ['POST', /^publications$/],
  ['PATCH', new RegExp(`^publications/${ID}$`)],
  ['DELETE', new RegExp(`^publications/${ID}$`)],
];

export const mayBeAsked = (method: string, path: string): boolean =>
  OPEN.some(([allowed, pattern]) => allowed === method && pattern.test(path));
