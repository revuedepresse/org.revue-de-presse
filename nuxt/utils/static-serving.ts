import { basename, extname, join, relative, resolve } from 'node:path';

/** What a manifest must be served as for a fetcher to accept it. */
export const MANIFEST_TYPE = 'application/manifest+json';

const TYPES: Record<string, string> = {
  '.webmanifest': MANIFEST_TYPE,
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

/** The media type for a file name, or octet-stream when it is not one served here. */
export function contentTypeFor(name: string): string {
  return TYPES[extname(name).toLowerCase()] ?? 'application/octet-stream';
}

/**
 * The file a request path names inside `root`, or undefined when it escapes.
 *
 * Only a plain file directly in `root` is served: the staging directory is
 * flat, so a path with any directory part in it is refused rather than
 * resolved, and `..` cannot climb out.
 */
export function resolveWithin(root: string, requestPath: string): string | undefined {
  const decoded = (() => {
    try {
      return decodeURIComponent(requestPath.split('?')[0] ?? '');
    } catch {
      return undefined;
    }
  })();

  if (decoded === undefined || !decoded.startsWith('/') || decoded.includes('\0')) {
    return undefined;
  }

  const wanted = decoded.slice(1);
  if (wanted === '' || wanted !== basename(wanted)) {
    return undefined;
  }

  const base = resolve(root);
  const candidate = resolve(join(base, wanted));
  const inside = relative(base, candidate);

  return inside === basename(wanted) ? candidate : undefined;
}
