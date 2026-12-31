import type { H3Event } from 'h3';

const HOUR = 60 * 60;
const YEAR = HOUR * 24 * 365;

/**
 * Holds an answer read from the build's own files: the edge keeps it until
 * the next deploy empties it, a browser for an hour.
 */
export const holdForTheBuild = (event: H3Event): void => {
  setResponseHeader(event, 'cache-control', `public, max-age=${HOUR}, s-maxage=${HOUR}`);
  setResponseHeader(event, 'netlify-cdn-cache-control', `public, durable, s-maxage=${YEAR}`);
};
