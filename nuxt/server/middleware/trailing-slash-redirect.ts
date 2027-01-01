// Sends an address written with a trailing slash to the same one without it.
//
// Nitro orders middleware by filename, and this one must sort after the gates
// that move an address and drop its slash in the same hop.

import { defineEventHandler, sendRedirect } from 'h3';
import { requestTargetFor } from '../utils/request-target';

// Not pages: each answers under rules of its own.
const LEFT_ALONE = /^\/(?:api|_[^/]*|\.[^/]*|__[^/]*)(?:\/|$)/;

export const withoutTrailingSlash = (target: string): string | undefined => {
  const [, pathname = '', query = ''] = /^([^?]*)(\?.*)?$/.exec(target) ?? [];
  if (!/[^/\\]/.test(pathname) || !pathname.endsWith('/') || LEFT_ALONE.test(pathname)) return undefined;

  // Rejoined from its segments: a target opening with two slashes would name
  // another host.
  const segments = pathname.split(/[\\/]+/).filter((segment) => segment !== '');

  return `/${segments.join('/')}${query}`;
};

export default defineEventHandler((event) => {
  if (event.method !== 'GET' && event.method !== 'HEAD') return;
  const target = withoutTrailingSlash(requestTargetFor(event));
  if (target === undefined) return;
  return sendRedirect(event, target, 301);
});
