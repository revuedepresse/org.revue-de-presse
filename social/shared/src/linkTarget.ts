import { readlink, realpath } from 'node:fs/promises';

/**
 * Where a file that is replaced in one rename has to be written: the file
 * itself, or the one a link names, so that the link stays. A link that leads
 * nowhere is an error, never a reason to write in its place.
 */
export async function linkTarget(path: string): Promise<string> {
  try {
    return await realpath(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    const missing = await readlink(path).catch(() => null);
    if (missing !== null) throw error;
    return path;
  }
}
