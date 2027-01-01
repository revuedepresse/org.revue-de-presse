// /robots.txt — what a crawler may fetch, read from the edition catalogue.
//
// A route rather than a file in public/ because an unpublished edition still
// answers at its own addresses: the pages ship with the deploy and only the
// flag decides whether the site advertises them. A static file would say
// `Allow: /` through that, and a crawler reaching an unlisted address by any
// other route would index an edition that has not launched.

import { defineEventHandler, setResponseHeader } from 'h3';
import { editionRoot, isPublished, usEditionEnabled } from '@revue-de-presse/addresses';
import { SITE_ORIGIN } from '../../utils/addresses';
import { PUBLISHER_LISTS } from '../../utils/publisher-lists';
import { FEED_SOURCES } from '../../utils/feeds';
import { readRules } from '../../utils/refused-crawlers';

export const SITEMAP_URL = `${SITE_ORIGIN}/sitemap_index.xml`;

// The editions no list publishes yet, as the addresses they answer at. An
// edition whose prefix is empty is never disallowed: that would close the
// whole site.
const unpublishedEditions = (enabled: boolean): string[] => {
  const dark = PUBLISHER_LISTS.filter((list) => !isPublished(list.id, enabled));
  const prefixes = dark.map((list) => editionRoot(list.locale, true));

  return [...new Set(prefixes)].filter((prefix) => prefix !== '');
};

const unpublishedFeeds = (enabled: boolean): string[] =>
  FEED_SOURCES.filter((source) => !isPublished(source.list, enabled)).map(({ path }) => path);

const refusedCrawlers = (): readonly string[] => readRules(process.env.REFUSAL_RULES).crawlers;

const closedTo = (crawlers: readonly string[]): string[] =>
  crawlers.length === 0 ? [] : [...crawlers.map((name) => `User-agent: ${name}`), 'Disallow: /', ''];

export const renderRobotsTxt = (
  enabled: boolean = usEditionEnabled(),
  crawlers: readonly string[] = refusedCrawlers(),
): string => {
  const disallowed = [...unpublishedEditions(enabled), ...unpublishedFeeds(enabled)];

  // Disallow before Allow: a crawler reading the original convention takes the
  // first rule that matches, and `Allow: /` placed first would answer for
  // every path and leave the rules below dead.
  return [
    ...closedTo(crawlers),
    'User-agent: *',
    ...disallowed.map((path) => `Disallow: ${path}`),
    'Allow: /',
    '',
    `Sitemap: ${SITEMAP_URL}`,
    '',
  ].join('\n');
};

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8');
  setResponseHeader(event, 'cache-control', 'public, max-age=900, s-maxage=900');

  return renderRobotsTxt();
});
