import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { sourcesOf } from '../../design-system/src/utils/sources';
import { PUBLISHER_LIST_IDS } from '../utils/publisher-lists';
import { YEAR_REVIEWS } from '../utils/year-reviews';
import { SOURCES_CHANGED, reviewLastmod } from './last-changes';

const ARTIFACTS = join(dirname(fileURLToPath(import.meta.url)), '../server/assets/revue-de-l-annee');
const digest = (parts: string[]): string =>
  createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 12);

const reviewDigest = (year: number): string =>
  digest(
    readdirSync(ARTIFACTS)
      .filter((name) => name.startsWith(`${year}-`) || !/^\d{4}-/.test(name))
      .filter((name) => name !== 'index.json')
      .sort()
      .flatMap((name) => [name, readFileSync(join(ARTIFACTS, name), 'utf8')]),
  );

// An avatar is left out: a new picture is not a change of the page's content.
const sourcesDigest = (list: string): string => {
  const { origin, roster } = sourcesOf(list);
  return digest([origin, ...roster.map(({ handle, displayName }) => `${handle} ${displayName}`)]);
};

// When one of these fails, the content moved: give it its new date in
// YEAR_REVIEWS or SOURCES_CHANGED, then record the new digest here.
describe('the day the sitemap says a page last changed', () => {
  it('moves with the content of each year in review', () => {
    expect(YEAR_REVIEWS.map(({ year, changed }) => [year, changed, reviewDigest(year)])).toEqual([
      [2025, '2027-01-01', '80b3a8a74d34'],
      [2026, '2027-01-01', 'ea0329402b58'],
    ]);
  });

  it('moves with the roster of each sources page', () => {
    expect(PUBLISHER_LIST_IDS.map((list) => [list, SOURCES_CHANGED[list], sourcesDigest(list)])).toEqual([
      ['presse-francaise', '2027-01-01', '179de7ea3c19'],
      ['medias-societaires-coop-medias', '2027-01-01', '5d7c4f7e3520'],
      ['presse-francaise-et-medias-societaires-coop-medias', '2027-01-01', 'e43d9406e2b2'],
      ['us', '2026-12-28', '29b42b918e77'],
    ]);
  });

  it('is never a day still to come', () => {
    const dates = [...Object.values(SOURCES_CHANGED), ...YEAR_REVIEWS.map(({ changed }) => changed)];
    expect(dates.filter((date) => Date.parse(date) > Date.now())).toEqual([]);
  });

  it('is refused for a year with no review', () => {
    expect(() => reviewLastmod(2024)).toThrow('no review of 2024');
  });
});
