// Writes server/assets/revue-de-l-annee/<year>-<list>.json and index.json from a
// directory of daily snapshots.
//
// I/O only: every decision lives in utils/year-review*.ts, which is why this
// file has no tests of its own and those do.
//
// Run by hand, not in CI — CI cannot reach the snapshots. The directory is
// given with --snapshots <dir> or YEAR_REVIEW_SNAPSHOTS, and there is
// deliberately no default: a wrong guess would silently write a review of
// whatever happened to be at that path, and the address of the collection is
// not this repository's business to record.
//
//   make year-review SNAPSHOTS=/path/to/a/local/copy

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { YEAR_REVIEWS, YEAR_REVIEW_YEARS } from '../utils/year-reviews';
import type { PublisherListId } from '../utils/publisher-lists';
import { DEFAULT_RANKING, type Ranking } from '../utils/rankings';
import {
  buildComparisonGrid,
  collectedCells,
  type GridCellInput,
} from '../utils/year-review-grid';
import { aggregateYear } from '../utils/year-review';
import type { SnapshotRecord, YearReviewAggregate } from '../utils/year-review';
import { withinSharedWindow } from '../utils/year-review-comparison';
import {
  buildBundle,
  snapshotFilename,
  type YearReviewIndex,
} from '../utils/year-review-bundle';

import {
  type ConstellationInput,
  buildConstellation,
} from '../utils/year-review-constellation-artifact';
import {
  type WeekReviewInput,
  buildWeekReview,
} from '../utils/week-review-artifact';
import { PUBLISHER_LIST_IDS } from '../utils/publisher-lists';

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = join(here, '..', 'server', 'assets', 'revue-de-l-annee');

const fail = (message: string): never => {
  process.stderr.write(`build-year-review: ${message}\n`);
  process.exit(1);
};

const snapshotsDir = (): string => {
  const flagIndex = process.argv.indexOf('--snapshots');
  const fromFlag = flagIndex >= 0 ? process.argv[flagIndex + 1] : undefined;
  const dir = fromFlag ?? process.env.YEAR_REVIEW_SNAPSHOTS;
  if (!dir) {
    return fail(
      'no snapshot directory given.\n' +
        '  Pass --snapshots <dir> or set YEAR_REVIEW_SNAPSHOTS.\n' +
        '  It should hold files named <YYYY-MM-DD>.<list>.end-of-day.json.',
    );
  }
  return dir;
};

const readDay = (
  dir: string,
  day: string,
  list: PublisherListId,
  ranking: Ranking = DEFAULT_RANKING,
): SnapshotRecord[] | undefined => {
  try {
    const parsed = JSON.parse(
      readFileSync(join(dir, snapshotFilename(day, list, ranking)), 'utf-8'),
    );
    return Array.isArray(parsed) ? (parsed as SnapshotRecord[]) : undefined;
  } catch {
    return undefined;
  }
};

// The days present for a (year, list), read from the directory listing rather
// than from a calendar: a day the collection missed must not become an empty
// day in the aggregate, which would drag every average towards zero.
const daysFor = (
  dir: string,
  year: number,
  list: PublisherListId,
  ranking: Ranking = DEFAULT_RANKING,
): string[] => {
  const suffix = `.${list}.${ranking}.json`;
  return readdirSync(dir)
    .filter((name) => name.startsWith(`${year}-`) && name.endsWith(suffix))
    .map((name) => name.slice(0, 10))
    .sort();
};

// A year of one (list, ranking), restricted to the window both years share —
// which is the only form the grid compares, so it is the only form read here.
const windowedAggregate = (
  dir: string,
  year: number,
  list: PublisherListId,
  ranking: Ranking,
): YearReviewAggregate | undefined => {
  const days = daysFor(dir, year, list, ranking)
    .map((day) => ({ day, records: readDay(dir, day, list, ranking) }))
    .filter((d): d is { day: string; records: SnapshotRecord[] } => d.records !== undefined);
  if (days.length === 0) return undefined;
  return aggregateYear({ year, list, ranking, days: withinSharedWindow(days) });
};

const main = (): void => {
  const dir = snapshotsDir();

  let files: string[];
  try {
    files = readdirSync(dir);
  } catch {
    return void fail(`cannot read the snapshot directory: ${dir}`);
  }
  if (files.length === 0) return void fail(`the snapshot directory is empty: ${dir}`);

  mkdirSync(outputDir, { recursive: true });

  // Previous year's aggregate per list, so each year is compared with the one
  // before it. Years are walked in order for exactly this reason.
  const previousByList = new Map<PublisherListId, YearReviewAggregate>();
  const index: YearReviewIndex = { years: [] };

  for (const { year, lists } of [...YEAR_REVIEWS].sort((a, b) => a.year - b.year)) {
    const written: PublisherListId[] = [];

    for (const list of lists) {
      const days = daysFor(dir, year, list);
      if (days.length === 0) {
        process.stderr.write(`  skipped ${year} ${list}: no snapshots found\n`);
        continue;
      }

      // Read each day once: the whole-year aggregate and the windowed one for
      // the next year's comparison are both built from this.
      const readDays = days
        .map((day) => ({ day, records: readDay(dir, day, list) }))
        .filter(
          (d): d is { day: string; records: SnapshotRecord[] } => d.records !== undefined,
        );

      const bundle = buildBundle({
        year,
        list,
        days: readDays,
        previousWindowed: previousByList.get(list),
      });

      writeFileSync(join(outputDir, `${year}-${list}.json`), JSON.stringify(bundle));

      // The next year compares against this one over the shared window, so
      // what is carried forward is the windowed aggregate, not the whole year.
      previousByList.set(
        list,
        aggregateYear({ year, list, days: withinSharedWindow(readDays) }),
      );
      written.push(list);

      process.stdout.write(
        `  ${year} ${list}: ${bundle.aggregate.coverage.collectedDays} days, ` +
          `${bundle.aggregate.coverage.appearances} appearances, ` +
          `${bundle.aggregate.standings.length} outlets\n`,
      );
    }

    if (written.length > 0) index.years.push({ year, lists: written });
  }

  writeFileSync(join(outputDir, 'index.json'), JSON.stringify(index));
  process.stdout.write(`  index.json: ${index.years.length} year(s)\n`);

  writeComparisonGrid(dir);
  writeConstellation(dir);
  writeWeekReview(dir);
};

// The comparison grid: the last two years, every list, every ranking.
//
// Read separately from the per-page bundles because it asks for more than they
// do — the first-sighting snapshots a page never shows — and written once
// rather than per page, because every page renders the same grid.
const writeComparisonGrid = (dir: string): void => {
  const years = [...YEAR_REVIEW_YEARS].sort((a, b) => a - b).slice(-2);
  if (years.length < 2) {
    process.stdout.write('  comparison-grid.json: skipped, fewer than two years\n');
    return;
  }
  const [before, after] = years as [number, number];

  const cells: GridCellInput[] = collectedCells().map(({ list, ranking }) => ({
    list,
    ranking,
    before: windowedAggregate(dir, before, list, ranking),
    after: windowedAggregate(dir, after, list, ranking),
  }));

  const missing = cells.filter((cell) => !cell.before || !cell.after);
  if (missing.length > 0) {
    // buildComparisonGrid would throw on these, and should: the registry
    // promised them. Naming them here is what makes that throw diagnosable.
    return void fail(
      'no snapshots for ' +
        missing.map((cell) => `${cell.list}/${cell.ranking}`).join(', ') +
        `, which utils/year-reviews.ts declares collected.\n` +
        '  Either the snapshot directory is incomplete or the registry is wrong.',
    );
  }

  const grid = buildComparisonGrid({ years: [before, after], cells });
  writeFileSync(join(outputDir, 'comparison-grid.json'), JSON.stringify(grid));

  const drawn = grid.cells.filter((cell) => cell.status === 'collected').length;
  process.stdout.write(
    `  comparison-grid.json: ${before}→${after}, ${drawn} of ${grid.cells.length} cells drawn\n`,
  );
};

const writeConstellation = (dir: string): void => {
  const years = [...YEAR_REVIEW_YEARS].sort((a, b) => a - b).slice(-2);
  if (years.length < 2) {
    process.stdout.write('  constellation.json: skipped, fewer than two years\n');
    return;
  }
  const [before, after] = years as [number, number];

  const days = Object.fromEntries(
    PUBLISHER_LIST_IDS.map((list) => [
      list,
      Object.fromEntries(
        [before, after].map((year) => [
          year,
          daysFor(dir, year, list, DEFAULT_RANKING)
            .map((day) => ({ day, records: readDay(dir, day, list, DEFAULT_RANKING) }))
            .filter((d): d is { day: string; records: SnapshotRecord[] } => d.records !== undefined),
        ]),
      ),
    ]),
  ) as ConstellationInput['days'];

  const constellation = buildConstellation({ years: [before, after], days });
  writeFileSync(join(outputDir, 'constellation.json'), JSON.stringify(constellation));

  for (const list of constellation.lists) {
    if (!list.collected) {
      process.stdout.write(`  constellation.json: ${list.list} not collected\n`);
      continue;
    }
    const [a, b] = list.years;
    process.stdout.write(
      `  constellation.json: ${list.list} ${a.nodes.length}/${b.nodes.length} media, ` +
        `${a.edges.length}/${b.edges.length} links\n`,
    );
  }
};

const writeWeekReview = (dir: string): void => {
  const years = [...YEAR_REVIEW_YEARS].sort((a, b) => a - b).slice(-2);
  if (years.length < 2) {
    process.stdout.write('  weeks.json: skipped, fewer than two years\n');
    return;
  }
  const [before, after] = years as [number, number];

  const days = Object.fromEntries(
    PUBLISHER_LIST_IDS.map((list) => [
      list,
      Object.fromEntries(
        [before, after].map((year) => [
          year,
          daysFor(dir, year, list, DEFAULT_RANKING)
            .map((day) => ({ day, records: readDay(dir, day, list, DEFAULT_RANKING) }))
            .filter((d): d is { day: string; records: SnapshotRecord[] } => d.records !== undefined),
        ]),
      ),
    ]),
  ) as WeekReviewInput['days'];

  const review = buildWeekReview({ years: [before, after], days });
  writeFileSync(join(outputDir, 'weeks.json'), JSON.stringify(review));

  for (const list of review.lists) {
    const both = list.weeks.filter((w) => w.years[0] && w.years[1]).length;
    const one = list.weeks.filter((w) => w.collected && !(w.years[0] && w.years[1])).length;
    process.stdout.write(
      `  weeks.json: ${list.list} ${both} weeks in both years, ${one} in one\n`,
    );
  }
};

main();
