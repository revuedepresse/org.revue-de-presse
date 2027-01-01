// Retires every spelling of a day's address but the one the site now emits.
//
// Middleware rather than a server route: a Nitro route at these paths would
// take precedence over the Nuxt pages. Nitro orders middleware by filename,
// and this one must sort before markdown-variant.ts.

import { defineEventHandler, getQuery, sendRedirect } from 'h3';
import { listForEdition, splitEdition } from '@revue-de-presse/addresses';
import { isDefaultList } from '../../utils/publisher-lists';
import {
  MARKDOWN_SUFFIX,
  datedPath,
  dayIsReal,
  legacyVariantFromQuery,
  parseDatedPath,
  variantPath,
} from '../../utils/addresses';
import { decodePath, requestPathFor } from '../utils/request-target';
import { survivingQuery } from '../utils/retired-query';

const DAY_ONLY = /^\/(\d{4}-\d{2}-\d{2})\/?$/;

// The address this request should have used, or undefined when it already did.
// One pass over the day, the variant and the suffix, so a request that is
// wrong several ways at once still resolves in a single hop.
export const redirectTargetFor = (
  path: string,
  query: Record<string, unknown>,
): string | undefined => {
  const decoded = decodePath(path);
  const rest = survivingQuery(query);

  const { locale, rest: afterEdition } = splitEdition(decoded);
  const dayOnly = DAY_ONLY.exec(afterEdition);
  if (dayOnly?.[1]) {
    // A day the calendar does not have has no correct address to send anyone to.
    if (!dayIsReal(dayOnly[1])) return undefined;
    const { list: named, ranking } = legacyVariantFromQuery(query);
    const list = listForEdition(locale, named);
    return `${datedPath(dayOnly[1], list)}${variantPath({ day: dayOnly[1], list, ranking })}${rest}`;
  }

  const withoutSlash =
    decoded.length > 1 && decoded.endsWith('/') ? decoded.slice(0, -1) : decoded;
  const parsed = parseDatedPath(withoutSlash);
  // Not ours to redirect. An unknown reading answers 404 at the page.
  if (!parsed) return undefined;

  // Once the path names a reading, the path wins over the query.
  const fromQuery = legacyVariantFromQuery(query);
  const list = isDefaultList(parsed.list) ? fromQuery.list : parsed.list;
  const ranking = parsed.ranking ?? fromQuery.ranking;

  const target =
    `${datedPath(parsed.day, list)}` +
    `${variantPath({ day: parsed.day, list, ranking })}` +
    `${parsed.markdown ? MARKDOWN_SUFFIX : ''}`;

  // Only a change of path is a redirect: a target that merely drops a retired
  // parameter has it put back by the layer in front of this one.
  return target === path ? undefined : `${target}${rest}`;
};

export default defineEventHandler((event) => {
  const pathname = requestPathFor(event);
  const target = redirectTargetFor(pathname, getQuery(event) as Record<string, unknown>);
  if (target === undefined) return;
  return sendRedirect(event, target, 301);
});
