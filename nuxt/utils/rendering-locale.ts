import { splitEdition } from '@revue-de-presse/addresses';
import type { Locale } from '@design-system/utils/i18n';

export const localeForPath = (path: string): Locale =>
  splitEdition(path === '' ? '/' : path).locale as Locale;
