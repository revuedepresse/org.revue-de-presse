import { pageDeclaresWebsite, pageNamesPublisher, sameAsUsernames, usernamesIn } from './evidence.ts';
import type { HtmlReader } from './htmlReader.ts';

export const customHtmlReader: HtmlReader = {
  usernamesIn,
  sameAsUsernames,
  pageDeclaresWebsite,
  pageNamesPublisher,
};
