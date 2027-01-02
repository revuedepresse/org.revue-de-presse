import { createError, defineEventHandler } from 'h3';
import { requestTargetFor } from '../utils/request-target';
import { opensStudio } from '../utils/studio-door';

const pathOf = (target: string): string => {
  const path = target.replace(/[?#].*$/, '');
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
};

/** Every address under /studio but the one in use is a page that does not exist. */
export default defineEventHandler((event) => {
  const path = pathOf(requestTargetFor(event));
  if (/^[\\/]+studio(?:[\\/]|$)/i.test(path) && !opensStudio(path)) throw createError({ statusCode: 404 });
});
