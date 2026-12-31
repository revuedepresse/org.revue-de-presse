/** How many times a thing is asked for before the asking stops. */
export const ATTEMPTS = 4;

/**
 * How long to wait before the next attempt, in milliseconds.
 *
 * It grows, because the thing that refused is often a connection being
 * recycled or a host drawing breath, and asking again immediately meets
 * whatever closed the last one.
 */
export const pauseBefore = (attempt: number): number => 500 * 2 ** (attempt - 1);

const wait = (ms: number): Promise<void> =>
  new Promise((settle) => {
    setTimeout(settle, ms);
  });

/**
 * Ask for something again when the asking itself fails.
 *
 * A run of several hours over one host meets a dropped connection sooner
 * or later — an HTTP/2 GOAWAY, a reset, a name that briefly does not
 * resolve — and a single unguarded await turns that into the end of the
 * run. Asking again is the difference between a blip and losing hours of
 * work. What is not retried is an answer that arrived: a refusal is the
 * host's decision and asking again will not change it.
 */
export const withRetries = async <T>(
  ask: () => Promise<T>,
  { pause = pauseBefore }: { pause?: number | ((attempt: number) => number) } = {},
): Promise<T> => {
  let last: unknown;

  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    try {
      return await ask();
    } catch (refused) {
      last = refused;

      if (attempt < ATTEMPTS) {
        await wait(typeof pause === 'number' ? pause : pause(attempt));
      }
    }
  }

  throw last;
};
