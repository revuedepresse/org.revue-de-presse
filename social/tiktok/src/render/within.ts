import { RenderArtifactError } from './recordScroll.ts';

/** Waits for something, but not forever. */
export async function within<T>(waited: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new RenderArtifactError(`gave up on ${what} after ${ms} ms`)),
      ms,
    );
  });
  try {
    return await Promise.race([waited, late]);
  } finally {
    clearTimeout(timer);
  }
}
