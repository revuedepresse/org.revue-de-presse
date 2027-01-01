// Gives every view of the year review one address, its path: the query
// spelling moves there for good, and a path naming what the review does not
// hold is marked missing for the page to answer 404.
//
// Middleware rather than a server route: a Nitro route at these paths would
// take precedence over the Nuxt pages.

import { defineEventHandler, getQuery, sendRedirect } from 'h3';
import { DEFAULT_LOCALE, listsForLocale, localeForList, type PublisherListId } from '@revue-de-presse/addresses';
import type { Opened } from '../../utils/opened-in-address';
import { FORMER_HOLDERS } from '../../utils/holder-names';
import { currentKeyword } from '../../utils/keyword-renames';
import {
  heldBy,
  namesAView,
  queryBesideReview,
  reviewAddressAt,
  type HeldMap,
} from '../../utils/review-addresses';
import { parseReviewPath, reviewAddressPath, type Period } from '../../utils/review-path';
import { periodKeyOf } from '../../utils/timeline-address';
import { isYearReviewAvailable } from '../../utils/year-reviews';
import { decodePath, requestPathFor } from '../utils/request-target';
import { readTopicMap, readTwoPresses } from '../utils/year-review-bundle';

declare module 'h3' {
  interface H3EventContext {
    /** The path names a view the review does not hold. */
    rdpReviewMissing?: boolean;
  }
}

export type ReviewHoldings = {
  holds: (opened: Opened) => boolean;
  has: (period: Period, year: number) => boolean;
};

type Periods = { grain: string; year: number; start: string }[];
type Presses = { weeks: Periods; months: Periods };
type Maps = { lists: readonly (HeldMap['lists'][number] & { list: string })[] };

/**
 * What the reviews of an edition hold. A list's own holdings would make a
 * link to an outlet missing as soon as its reader chose another list. An
 * artifact that cannot be read refuses nothing.
 */
export const holdingsFrom = (
  list: PublisherListId,
  maps: Maps | undefined,
  presses: Presses | undefined,
): ReviewHoldings => {
  const locale = localeForList(list);
  const held = (maps?.lists ?? [])
    .filter((entry) => listsForLocale(locale).some((one) => one.id === entry.list))
    .map((entry) => heldBy({ lists: [entry] }));

  return {
    holds: (opened) => {
      if (maps === undefined) return true;
      if (opened.kind === 'detenteur' && locale !== DEFAULT_LOCALE) return false;

      return held.some((holds) => holds(opened));
    },
    has: ({ grain, key }, year) =>
      presses === undefined ||
      (grain === 'mois' ? presses.months : presses.weeks).some(
        (period) => period.year === year && periodKeyOf(period) === key,
      ),
  };
};

const withQuery = (path: string, query: Record<string, unknown>): string => {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value === undefined) continue;
    for (const one of Array.isArray(value) ? value : [value]) params.append(name, String(one));
  }
  const spelled = params.toString();

  return spelled === '' ? path : `${path}?${spelled}`;
};

export type ReviewPathAnswer = { redirect: string } | { missing: true };

export const reviewPathAnswerFor = async (
  path: string,
  query: Record<string, unknown>,
  holdingsOf: (list: PublisherListId) => Promise<ReviewHoldings>,
): Promise<ReviewPathAnswer | undefined> => {
  const written = parseReviewPath(path);
  const address = reviewAddressAt(path, query);
  if (written === undefined || address === undefined) return undefined;
  if (!isYearReviewAvailable(address.year, address.list)) return undefined;

  if (address.opened?.kind === 'sujet') {
    const name = currentKeyword(address.opened.name, localeForList(address.list));
    address.opened = { kind: 'sujet', name };
  }

  if (
    address.opened?.kind === 'detenteur' &&
    localeForList(address.list) === DEFAULT_LOCALE &&
    Object.hasOwn(FORMER_HOLDERS, address.opened.name)
  ) {
    const name = FORMER_HOLDERS[address.opened.name];
    if (name === undefined) delete address.opened;
    else address.opened = { kind: 'detenteur', name };
  }

  if (address.period !== undefined || address.opened !== undefined) {
    const { holds, has } = await holdingsOf(address.list);
    const lost = address.period !== undefined && !has(address.period, address.year);
    const unheld = address.opened !== undefined && !holds(address.opened);

    if (namesAView(written) && (lost || unheld)) return { missing: true };
    if (lost) delete address.period;
    if (unheld) delete address.opened;
  }

  const target = reviewAddressPath(address);

  // Only a change of path is a redirect: the host in front puts back a query
  // the target dropped, and the same path would be asked for again, forever.
  if (decodePath(target) === decodePath(path)) return undefined;

  return { redirect: withQuery(target, queryBesideReview(query)) };
};

export default defineEventHandler(async (event) => {
  const answer = await reviewPathAnswerFor(
    requestPathFor(event),
    getQuery(event),
    async (list) => holdingsFrom(list, await readTopicMap(), await readTwoPresses(list)),
  );
  if (answer === undefined) return;
  if ('redirect' in answer) return sendRedirect(event, answer.redirect, 301);

  event.context.rdpReviewMissing = true;
});
