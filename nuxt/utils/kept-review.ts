import { parseYearReviewPath } from './addresses';
import { listOfReviewAt } from './year-review-read';

/** The key a review's two presses are held under, one per list and year. */
export const twoPressesKey = (list: string, year: number | undefined): string =>
  `two-presses-${list}-${year ?? 'tout'}`;

type Asked = {
  path: string;
  query: Record<string, unknown>;
  offline: boolean;
  /** The keys of what the page on screen was served with. */
  carried: readonly string[];
  /** Whether what a list needs can be read, from the worker or otherwise. */
  read: (list: string, year: number) => Promise<boolean>;
};

/**
 * The query to read a review with when the list it names was never kept and
 * nothing can be fetched: the page's own list, which it carries. Undefined
 * where the address can stand.
 */
export const addressToRead = async ({
  path,
  query,
  offline,
  carried,
  read,
}: Asked): Promise<Record<string, unknown> | undefined> => {
  const year = parseYearReviewPath(path)?.year;
  if (!offline || year === undefined || query.liste === undefined) return undefined;

  const list = listOfReviewAt(path, query.liste);
  if (carried.includes(twoPressesKey(list, year))) return undefined;
  if (!carried.includes(twoPressesKey(listOfReviewAt(path, undefined), year))) return undefined;
  if (await read(list, year)) return undefined;

  const { liste: _unread, ...rest } = query;
  return rest;
};
