import { archiveMonths, parseArchivePath, yesterday } from '@revue-de-presse/addresses';

/** Whether a path names a month its list has a settled day in. */
export const archiveIsHeld = (path: string, until: Date = yesterday()): boolean => {
  const named = parseArchivePath(path);

  return named !== undefined && archiveMonths(named.list, until).includes(named.month);
};
