import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { OutletSource, ReviewSources, SubjectSource } from './review-urls';

// The artifacts the review is built from. Read at build time from the same
// files the server reads at run time, so the sitemap advertises the views the
// pages can actually show rather than a second, drifting list of them.
const ARTIFACTS = join(dirname(fileURLToPath(import.meta.url)), '../server/assets/revue-de-l-annee');

type Period = { start: string };
type TwoPresses = { weeks: Period[]; months: Period[] };
type Region = { label: string; from?: string; to?: string };
type Outlet = { handle: string; years?: { year: number; articles: number }[] };
type TopicMap = { lists: { list: string; map: { regions: Region[]; outlets: Outlet[] } }[] };
type Holder = { id: string };

const read = <T>(name: string): T | undefined => {
  try {
    return JSON.parse(readFileSync(join(ARTIFACTS, name), 'utf8')) as T;
  } catch {
    return undefined;
  }
};

const periodsOf = (artifact: TwoPresses | undefined): { weeks: string[]; months: string[] } => ({
  weeks: (artifact?.weeks ?? []).map((period) => period.start),
  months: (artifact?.months ?? []).map((period) => period.start.slice(0, 7)),
});

const subjectsOf = (regions: Region[]): SubjectSource[] =>
  regions
    .filter((region) => typeof region.label === 'string' && region.label !== '')
    .map((region) => ({
      label: region.label,
      from: region.from ?? '0000',
      to: region.to ?? '9999',
    }));

const outletsOf = (outlets: Outlet[]): OutletSource[] =>
  outlets.map((outlet) => ({
    handle: outlet.handle,
    years: (outlet.years ?? [])
      .filter((entry) => entry.articles > 0)
      .map((entry) => entry.year),
  }));

/** The lists whose holdings are recorded: the French press, and it alone. */
const HOLDINGS_OF = 'presse-francaise';

export const reviewSourcesFromArtifacts = (): ReviewSources => {
  const fr = periodsOf(read<TwoPresses>('two-presses.json'));
  const us = periodsOf(read<TwoPresses>('two-presses.us.json'));
  const holders = (read<Holder[]>('media-holders.json') ?? []).map((holder) => holder.id);

  const periods: ReviewSources['periods'] = { us };
  const maps: ReviewSources['maps'] = {};

  for (const artifact of ['topic-map.json', 'topic-map.us.json']) {
    for (const entry of read<TopicMap>(artifact)?.lists ?? []) {
      periods[entry.list] = entry.list === 'us' ? us : fr;
      maps[entry.list] = {
        subjects: subjectsOf(entry.map.regions ?? []),
        outlets: outletsOf(entry.map.outlets ?? []),
        holders: entry.list === HOLDINGS_OF ? holders : [],
      };
    }
  }

  return { periods, maps };
};
