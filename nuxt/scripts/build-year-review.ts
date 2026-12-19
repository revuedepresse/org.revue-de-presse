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
import { YEAR_REVIEWS } from '../utils/year-reviews';
import type { PublisherListId } from '../utils/publisher-lists';
import { aggregateYear } from '../utils/year-review';
import type { SnapshotRecord, YearReviewAggregate } from '../utils/year-review';
import { withinSharedWindow } from '../utils/year-review-comparison';
import {
  buildBundle,
  snapshotFilename,
  type YearReviewIndex,
} from '../utils/year-review-bundle';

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
): SnapshotRecord[] | undefined => {
  try {
    const parsed = JSON.parse(readFileSync(join(dir, snapshotFilename(day, list)), 'utf-8'));
    return Array.isArray(parsed) ? (parsed as SnapshotRecord[]) : undefined;
  } catch {
    return undefined;
  }
};

// The days present for a (year, list), read from the directory listing rather
// than from a calendar: a day the collection missed must not become an empty
// day in the aggregate, which would drag every average towards zero.
const daysFor = (dir: string, year: number, list: PublisherListId): string[] => {
  const suffix = `.${list}.end-of-day.json`;
  return readdirSync(dir)
    .filter((name) => name.startsWith(`${year}-`) && name.endsWith(suffix))
    .map((name) => name.slice(0, 10))
    .sort();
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
};

main();
