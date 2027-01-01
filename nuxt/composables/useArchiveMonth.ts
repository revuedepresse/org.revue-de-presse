import { dateFromYmd, yesterdayYmd } from '@revue-de-presse/addresses';

import { archiveIsHeld } from '~/utils/archive-pages';

/** Whether a month is held as of the day the server rendered, not the reader's. */
export const useArchiveMonth = (path: string): boolean =>
  archiveIsHeld(path, dateFromYmd(useState('home-day', () => yesterdayYmd()).value));
