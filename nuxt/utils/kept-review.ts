import { listsForLocale, localeForList } from '@revue-de-presse/addresses';
import { reviewAddressPath } from './review-path';
import { reviewAddressAt } from './review-addresses';

/** The key a review's two presses are held under, one per list and year. */
export const twoPressesKey = (list: string, year: number | undefined): string =>
  `two-presses-${list}-${year ?? 'tout'}`;

type Asked = {
  /** The address in the bar, which the kept page may not have been served at. */
  path: string;
  query: Record<string, unknown>;
  /** The path the page on screen was rendered at. */
  shown: string;
  offline: boolean;
  /** The keys of what the page on screen was served with. */
  carried: readonly string[];
  /** Whether what a list needs can be read, from the worker or otherwise. */
  read: (list: string, year: number) => Promise<boolean>;
};

/**
 * The path to read a kept review at when nothing can be fetched: the view the
 * address names, on the list the page carries when its own was never kept.
 * Undefined where the page can stand as it is.
 */
export const addressToRead = async ({
  path,
  query,
  shown,
  offline,
  carried,
  read,
}: Asked): Promise<string | undefined> => {
  const address = offline ? reviewAddressAt(path, query) : undefined;
  if (address === undefined) return undefined;

  const holds = (list: string): boolean => carried.includes(twoPressesKey(list, address.year));
  const kept = listsForLocale(localeForList(address.list)).find((list) => holds(list.id))?.id;
  if (kept === undefined) return undefined;

  const list =
    holds(address.list) || (await read(address.list, address.year)) ? address.list : kept;
  const target = reviewAddressPath({ ...address, list });

  return target === shown ? undefined : target;
};
