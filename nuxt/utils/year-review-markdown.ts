// The Markdown representation of a year review, for an agent rather than a
// browser.
//
// This is the representation the aggregates suit best: standings and movements
// are tables, and a table reads as well in Markdown as on a page. The charts
// are the part that does not travel — coordinates and path strings mean
// nothing to a reader — so they are omitted rather than described.
//
// Frontmatter follows utils/markdown-digest.ts, including its quoting, so an
// agent that can read a dated digest can read this without learning a second
// shape.

import { BLUESKY_SITE } from '@revue-de-presse/addresses/bluesky-hosts';
import {
  SITE_ORIGIN,
  yearReviewHtmlUrlFor,
  yearReviewMarkdownUrlFor,
  type YearReviewVariant,
} from './addresses';
import { PUBLISHER_LISTS } from './publisher-lists';
import type { YearReviewBundle } from './year-review-bundle';
import { yearReviewTitleFor } from './page-meta-text';
import { localeForList, segmentsFor, type Locale } from '@revue-de-presse/addresses';

const listLabel = (variant: YearReviewVariant): string =>
  PUBLISHER_LISTS.find((l) => l.id === variant.list)?.label ?? variant.list;

// A YAML double-quoted scalar, as markdown-digest.ts writes them: frontmatter
// is parsed by whatever reads the file, so a label carrying a quote survives.
const yamlString = (value: string): string =>
  `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

type Window = NonNullable<YearReviewBundle['comparison']>['sharedWindow'];

type Wording = {
  percent: (value: string) => string;
  intro: (list: string, year: number, days: number, appearances: number) => string;
  coverage: string;
  collectedDays: string;
  appearances: string;
  shortDays: string;
  topThree: string;
  topTen: string;
  standings: (year: number) => string;
  standingsColumns: string;
  comparison: (before: number, after: number) => string;
  sameLength: (before: number, after: number, window: Window) => string;
  otherLength: (before: number, after: number, window: Window) => string;
  window: (window: Window) => string;
  engagement: string;
  movementsColumns: (before: number, after: number) => string;
  entered: string;
  left: string;
  held: string;
};

const dayOf = (day: string, locale: Locale): string =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });

const FRENCH: Wording = {
  percent: (value) => `${value} %`,
  intro: (list, year, days, appearances) =>
    `Les médias de ${list} les plus relayés sur Bluesky en ${year}, ` +
    `relevés sur ${days} journées de collecte ` +
    `(${appearances} présences dans le palmarès quotidien).`,
  coverage: 'Couverture',
  collectedDays: 'Journées de collecte : ',
  appearances: 'Présences relevées : ',
  shortDays: 'Journées incomplètes (moins de dix publications) : ',
  topThree: 'Part des trois premiers médias : ',
  topTen: 'Part des dix premiers médias : ',
  standings: (year) => `Palmarès ${year}`,
  standingsColumns: '| Média | Présences | Jours présents | Série | Part | Engagement |',
  comparison: (before, after) => `Comparaison ${before} – ${after}`,
  sameLength: (before, after, window) =>
    `Les deux années sont comparées sur la période que toutes deux couvrent, ` +
    `du ${dayOf(window.from, 'fr-FR')} au ${dayOf(window.to, 'fr-FR')} : ${window.daysBefore} journées de ` +
    `collecte en ${before} comme en ${after}. Des durées identiques, donc aucune ` +
    `pondération. Les rangs et les taux ci-dessous portent sur cette période, ` +
    `non sur les années entières décrites plus haut.`,
  otherLength: (before, after, window) =>
    `Les deux années sont comparées sur la période que toutes deux couvrent, ` +
    `du ${dayOf(window.from, 'fr-FR')} au ${dayOf(window.to, 'fr-FR')} : ${window.daysBefore} journées de ` +
    `collecte en ${before} contre ${window.daysAfter} en ${after}. ` +
    `Les durées diffèrent : l'engagement par présence n'en dépend pas, et les rangs ` +
    `sont ceux de cette période, non des années entières décrites plus haut.`,
  window: (window) => `Période retenue : ${window.from} – ${window.to}.`,
  engagement: 'Engagement moyen par présence : ',
  movementsColumns: (before, after) => `| Média | Rang ${before} | Rang ${after} | Évolution |`,
  entered: 'entré',
  left: 'sorti',
  held: 'stable',
};

const ENGLISH: Wording = {
  percent: (value) => `${value}%`,
  intro: (list, year, days, appearances) =>
    `The ${list} outlets most relayed on Bluesky in ${year}, ` +
    `recorded over ${days} days of collection ` +
    `(${appearances} appearances in the daily top 10).`,
  coverage: 'Coverage',
  collectedDays: 'Days of collection: ',
  appearances: 'Appearances recorded: ',
  shortDays: 'Incomplete days (fewer than ten publications): ',
  topThree: 'Share of the top three outlets: ',
  topTen: 'Share of the top ten outlets: ',
  standings: (year) => `${year} standings`,
  standingsColumns: '| Outlet | Appearances | Days present | Longest streak | Share | Engagement |',
  comparison: (before, after) => `${before} – ${after} comparison`,
  sameLength: (before, after, window) =>
    `The two years are compared over the period both cover, ` +
    `${dayOf(window.from, 'en-US')} to ${dayOf(window.to, 'en-US')}: ${window.daysBefore} days of ` +
    `collection in ${before} and in ${after} alike. The lengths are the same, so nothing is ` +
    `weighted. The ranks and rates below are for that period, ` +
    `not for the whole years described above.`,
  otherLength: (before, after, window) =>
    `The two years are compared over the period both cover, ` +
    `${dayOf(window.from, 'en-US')} to ${dayOf(window.to, 'en-US')}: ${window.daysBefore} days of ` +
    `collection in ${before} against ${window.daysAfter} in ${after}. ` +
    `The lengths differ: engagement per appearance does not depend on them, and the ranks ` +
    `are those of that period, not of the whole years described above.`,
  window: (window) => `Period compared: ${window.from} – ${window.to}.`,
  engagement: 'Average engagement per appearance: ',
  movementsColumns: (before, after) => `| Outlet | ${before} rank | ${after} rank | Change |`,
  entered: 'entered',
  left: 'left',
  held: 'unchanged',
};

// The French page answers without its prefix, as the dated digests name it.
const termsPathFor = (locale: Locale): string =>
  locale === 'fr-FR'
    ? `/${segmentsFor(locale).terms}`
    : `/${locale}/${segmentsFor(locale).terms}`;

const wordingFor = (locale: Locale): Wording => (locale === 'fr-FR' ? FRENCH : ENGLISH);

const integer = (n: number): string => String(Math.round(n));

export const renderYearReviewMarkdown = (opts: {
  variant: YearReviewVariant;
  bundle: YearReviewBundle;
}): string => {
  const { variant, bundle } = opts;
  const { aggregate, comparison } = bundle;
  const label = listLabel(variant);
  const title = yearReviewTitleFor(variant);
  const locale = localeForList(variant.list);
  const say = wordingFor(locale);
  const pct = (share: number): string => say.percent((share * 100).toFixed(1));

  const frontmatter = [
    '---',
    `title: ${yamlString(title)}`,
    `url: ${yearReviewHtmlUrlFor(variant)}`,
    `markdown_url: ${yearReviewMarkdownUrlFor(variant)}`,
    `year: ${variant.year}`,
    `list: ${variant.list}`,
    `list_label: ${yamlString(label)}`,
    // One ranking only; spelled out so an agent need not infer it from silence.
    `ranking: ${aggregate.ranking}`,
    `collected_days: ${aggregate.coverage.collectedDays}`,
    `appearances: ${aggregate.coverage.appearances}`,
    `outlets: ${aggregate.standings.length}`,
    `source: ${BLUESKY_SITE}`,
    // No `licence:` field, for the reason the dated digests record: the GPL
    // covers the code, not the publication record these counts describe.
    `terms: ${SITE_ORIGIN}${termsPathFor(locale)}`,
    '---',
  ].join('\n');

  const intro = say.intro(
    label,
    variant.year,
    aggregate.coverage.collectedDays,
    aggregate.coverage.appearances,
  );

  // Appearances and days present are both reported, because they are not the
  // same number: an outlet can hold more than one of a day's ten places.
  const standings = [
    `## ${say.standings(variant.year)}`,
    '',
    say.standingsColumns,
    '| --- | ---: | ---: | ---: | ---: | ---: |',
    ...aggregate.standings.map(
      (o) =>
        `| ${o.handle} | ${o.appearances} | ${o.daysPresent} | ${o.longestStreak} | ` +
        `${pct(o.shareOfAppearances)} | ${integer(o.engagement)} |`,
    ),
  ].join('\n');

  const coverage = [
    `## ${say.coverage}`,
    '',
    `- ${say.collectedDays}${aggregate.coverage.collectedDays}`,
    `- ${say.appearances}${aggregate.coverage.appearances}`,
    `- ${say.shortDays}${aggregate.coverage.daysShortOfTen}`,
    `- ${say.topThree}${pct(aggregate.concentration.top3Share)}`,
    `- ${say.topTen}${pct(aggregate.concentration.top10Share)}`,
  ].join('\n');

  const sections = [frontmatter, '', `# ${title}`, '', intro, '', coverage, '', standings];

  if (comparison) {
    const [before, after] = comparison.years;
    sections.push(
      '',
      `## ${say.comparison(before, after)}`,
      '',
      comparison.sharedWindow.equalLength
        ? say.sameLength(before, after, comparison.sharedWindow)
        : say.otherLength(before, after, comparison.sharedWindow),
      '',
      say.window(comparison.sharedWindow),
      '',
      `- ${say.engagement}${integer(comparison.perAppearance.before)} → ` +
        `${integer(comparison.perAppearance.after)}`,
      `- ${say.topThree}${pct(comparison.concentration.before)} → ` +
        `${pct(comparison.concentration.after)}`,
      '',
      say.movementsColumns(before, after),
      '| --- | ---: | ---: | --- |',
      ...comparison.movements.map((m) => {
        const was = m.rankBefore ?? '—';
        const now = m.rankAfter ?? '—';
        const change =
          m.status === 'entered'
            ? say.entered
            : m.status === 'left'
              ? say.left
              : m.movement === 0
                ? say.held
                : m.movement! > 0
                  ? `+${m.movement}`
                  : String(m.movement);
        return `| ${m.handle} | ${was} | ${now} | ${change} |`;
      }),
    );
  }

  return `${sections.join('\n')}\n`;
};
