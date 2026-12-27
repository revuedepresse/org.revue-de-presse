import { captureUrlFor } from './captureUrl.ts';
import type { PublisherList } from '../types.ts';

export class EditionNotPublishedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EditionNotPublishedError';
  }
}

/**
 * Whether the site publishes the page this list's video is a capture of.
 *
 * A video is a recording of a real page, so a list whose edition the site does
 * not serve yet has nothing to record. Asked before the browser starts: the
 * renderer does check the status it lands on, but only after paying for a
 * browser, a navigation and a thirty-second timeout, and it reports the miss
 * as a failed render rather than as a list whose turn has not come.
 *
 * Only a definite 404 answers "not published". Anything else -- a timeout, a
 * 500, a refused connection -- is left to the renderer, which fails loudly on
 * it; a publisher that skipped a list whenever a check was inconvenient would
 * be worse than one that tried and said why it could not.
 */
export async function assertEditionPublished(
  baseUrl: string,
  date: string,
  list: PublisherList,
  fetchImpl: typeof fetch = fetch,
): Promise<void> {
  const url = captureUrlFor(baseUrl, date, list);

  let status: number;
  try {
    status = (await fetchImpl(url, { method: 'HEAD', redirect: 'follow' })).status;
  } catch {
    return;
  }

  if (status === 404) {
    throw new EditionNotPublishedError(
      `the site does not publish ${list} yet: ${url} answers 404`,
    );
  }
}
