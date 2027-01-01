import { blueskyProfileUrl } from '@revue-de-presse/addresses/bluesky-hosts';
import type { PublisherList } from '../types.ts';
import { RenderInvariantError } from './recordScroll.ts';

// The address BlueskyPostCard builds from a publication's handle, and
// nothing else: `profileUrl`.
export const PROFILE_URL_PREFIX = blueskyProfileUrl('');

export class PageMarkupError extends RenderInvariantError {
  constructor(message: string) {
    super(message);
    this.name = 'PageMarkupError';
  }
}

export class RankingDisagreementError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RankingDisagreementError';
  }
}

export function handleFromProfileUrl(href: string | null | undefined): string | undefined {
  if (typeof href !== 'string') return undefined;
  if (!href.startsWith(PROFILE_URL_PREFIX)) return undefined;

  const handle = href.slice(PROFILE_URL_PREFIX.length).split(/[/?#]/)[0] ?? '';

  return handle === '' ? undefined : handle;
}

// The handle of every publication photographed, in the order the pan reaches
// them. Throws on a link it cannot read rather than returning a shorter list.
export function publicationsPhotographed(hrefs: readonly (string | null | undefined)[]): string[] {
  return hrefs.map((href, index) => {
    const handle = handleFromProfileUrl(href);
    if (handle === undefined) {
      throw new PageMarkupError(
        `post ${index + 1} of the capture names no source: expected a ${PROFILE_URL_PREFIX}<handle> link, read ${JSON.stringify(href)}`,
      );
    }

    return handle;
  });
}

// Throws unless the photographed order is the API's ranking for that day,
// its first `photographed.length` entries.
export function assertRankingAgrees(
  photographed: readonly string[],
  ranked: readonly string[],
  context: { date: string; list: PublisherList },
): void {
  const compared = ranked.slice(0, photographed.length);
  if (
    compared.length === photographed.length &&
    compared.every((handle, index) => handle === photographed[index])
  ) {
    return;
  }

  throw new RankingDisagreementError(
    `the page captured for ${context.date} (${context.list}) does not show the ranking the API serves: ` +
      `captured [${photographed.join(', ')}], ranked [${compared.join(', ')}]`,
  );
}
