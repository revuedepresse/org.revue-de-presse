import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  LATEST_YEAR_REVIEW,
  YEAR_REVIEWS,
  YEAR_REVIEW_YEARS,
  isYearReviewAvailable,
  yearReviewFromParam,
  yearReviewRankingsFor,
  isYearReviewCellCollected,
  YEAR_REVIEW_CELLS,
} from './year-reviews';
import { listFromApiId } from './artifact-vocabulary';
import { apiIdOf } from './publisher-lists';

describe('the years the review carries', () => {
  it('carries 2025 and 2026 for all three lists', () => {
    expect(YEAR_REVIEW_YEARS).toEqual([2025, 2026]);
    expect(isYearReviewAvailable(2026, 'medias-societaires-coop-medias')).toBe(true);
    expect(isYearReviewAvailable(2025, 'presse-francaise-et-medias-societaires-coop-medias')).toBe(true);
  });

  it('refuses a year it does not carry', () => {
    expect(isYearReviewAvailable(2027, 'presse-francaise')).toBe(false);
    expect(yearReviewFromParam('2027')).toBeUndefined();
    expect(yearReviewFromParam('banana')).toBeUndefined();
    expect(yearReviewFromParam('2026')).toBe(2026);
  });

  it('names the most recent year it carries', () => {
    expect(LATEST_YEAR_REVIEW).toBe(2026);
  });

  it('starts no earlier than the day the lists began', () => {
    // The lists start 2025-03-04 (publisher-lists.ts); a 2024 review could
    // only ever be empty.
    expect(YEAR_REVIEWS.every((entry) => entry.year >= 2025)).toBe(true);
  });
});

describe('the registry against the generated files', () => {
  it('carries exactly the pairs the generator wrote', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const index = JSON.parse(
      readFileSync(join(here, '..', 'server', 'assets', 'revue-de-l-annee', 'index.json'), 'utf-8'),
    ) as { years: { year: number; lists: string[] }[] };
    const fromIndex = index.years
      .flatMap((y) => y.lists.map((l) => `${y.year}-${l}`))
      .sort();
    const fromRegistry = YEAR_REVIEWS.flatMap((y) =>
      y.lists.map((l) => `${y.year}-${apiIdOf(l)}`),
    ).sort();
    expect(fromIndex).toEqual(fromRegistry);
  });
});

describe('the rankings each list can be reviewed on', () => {
  it('offers both rankings for the coop lists', () => {
    expect(yearReviewRankingsFor('medias-societaires-coop-medias')).toEqual(['end-of-day', 'first-sighting']);
    expect(yearReviewRankingsFor('presse-francaise-et-medias-societaires-coop-medias')).toEqual(['end-of-day', 'first-sighting']);
  });

  it('offers the French media list the end-of-day ranking alone', () => {
    // Collection never ran first-sighting for `fr`: there is no
    // <day>.fr.first-sighting.json in either year.
    expect(yearReviewRankingsFor('presse-francaise')).toEqual(['end-of-day']);
    expect(isYearReviewCellCollected('presse-francaise', 'first-sighting')).toBe(false);
    expect(isYearReviewCellCollected('presse-francaise', 'end-of-day')).toBe(true);
  });

  it('declares every list-and-ranking pair, collected or not', () => {
    // The uncollected pair is named rather than dropped: a grid that omits it
    // silently reads as a grid of five equals.
    expect(YEAR_REVIEW_CELLS).toEqual([
      { list: 'presse-francaise', ranking: 'end-of-day', collected: true },
      { list: 'presse-francaise', ranking: 'first-sighting', collected: false },
      { list: 'medias-societaires-coop-medias', ranking: 'end-of-day', collected: true },
      { list: 'medias-societaires-coop-medias', ranking: 'first-sighting', collected: true },
      { list: 'presse-francaise-et-medias-societaires-coop-medias', ranking: 'end-of-day', collected: true },
      { list: 'presse-francaise-et-medias-societaires-coop-medias', ranking: 'first-sighting', collected: true },
    ]);
  });
});

describe('the cell registry against the generated grid', () => {
  it('declares exactly the cells the generator drew, and the one it could not', () => {
    // The counterpart of the index.json check above. A cell the registry calls
    // collected but the grid left empty would be published as a fact about the
    // collection rather than the generator fault it is.
    const here = dirname(fileURLToPath(import.meta.url));
    const grid = JSON.parse(
      readFileSync(
        join(here, '..', 'server', 'assets', 'revue-de-l-annee', 'comparison-grid.json'),
        'utf-8',
      ),
    ) as { cells: { list: string; ranking: string; status: string }[] };

    // Read as the app reads it: an artifact written before the lists were
    // renamed names them as the API did, one written since names them as the
    // site does, and the translation is what makes the two the same.
    expect(
      grid.cells.map((cell) => ({
        list: listFromApiId(cell.list),
        ranking: cell.ranking,
        collected: cell.status === 'collected',
      })),
    ).toEqual(YEAR_REVIEW_CELLS.map((cell) => ({ ...cell })));
  });
});

describe('the US list reads the same years as the French ones', () => {
  it('is reviewed for 2026', () => {
    expect(isYearReviewAvailable(2026, 'us')).toBe(true);
  });

  // Collection began on 2025-03-04 for every list, the US roster included,
  // so 2025 is the same part-year in both editions. Offering it to one and
  // not the other was a rule the French review did not itself follow.
  it('is reviewed for 2025, the part-year both editions share', () => {
    expect(isYearReviewAvailable(2025, 'us')).toBe(true);
  });

  it('leaves the French lists as they were', () => {
    expect(isYearReviewAvailable(2025, 'presse-francaise')).toBe(true);
    expect(isYearReviewAvailable(2026, 'presse-francaise')).toBe(true);
  });
});
