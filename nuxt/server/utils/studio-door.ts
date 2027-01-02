import { createHash, timingSafeEqual } from 'node:crypto';

const KEY = /^[\w-]+$/;
const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/** The studio's address, whose last part is ours to choose; none until it is. */
export function studioPath(): string | undefined {
  const key = String(useRuntimeConfig().studioPath ?? '');

  return KEY.test(key) ? `/studio/${key}` : undefined;
}

export function opensStudio(path: string): boolean {
  const open = studioPath();

  return open !== undefined && timingSafeEqual(digest(path), digest(open));
}
