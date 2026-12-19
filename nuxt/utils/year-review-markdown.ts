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

import {
  SITE_ORIGIN,
  yearReviewHtmlUrlFor,
  yearReviewMarkdownUrlFor,
  type YearReviewVariant,
} from './addresses';
import { PUBLISHER_LISTS } from './publisher-lists';
import type { YearReviewBundle } from './year-review-bundle';
import { yearReviewTitleFor } from './page-meta-text';

const listLabel = (variant: YearReviewVariant): string =>
  PUBLISHER_LISTS.find((l) => l.id === variant.list)?.label ?? variant.list;

// A YAML double-quoted scalar, as markdown-digest.ts writes them: frontmatter
// is parsed by whatever reads the file, so a label carrying a quote survives.
const yamlString = (value: string): string =>
  `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

const pct = (share: number): string => `${(share * 100).toFixed(1)} %`;

const integer = (n: number): string => String(Math.round(n));

export const renderYearReviewMarkdown = (opts: {
  variant: YearReviewVariant;
  bundle: YearReviewBundle;
}): string => {
  const { variant, bundle } = opts;
  const { aggregate, comparison } = bundle;
  const label = listLabel(variant);
  const title = yearReviewTitleFor(variant);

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
    `source: https://bsky.app`,
    // No `licence:` field, for the reason the dated digests record: the GPL
    // covers the code, not the publication record these counts describe.
    `terms: ${SITE_ORIGIN}/conditions-utilisation`,
    '---',
  ].join('\n');

  const intro =
    `Les médias de ${label} les plus relayés sur Bluesky en ${variant.year}, ` +
    `relevés sur ${aggregate.coverage.collectedDays} journées de collecte ` +
    `(${aggregate.coverage.appearances} présences dans le palmarès quotidien).`;

  // Appearances and days present are both reported, because they are not the
  // same number: an outlet can hold more than one of a day's ten places.
  const standings = [
    `## Palmarès ${variant.year}`,
    '',
    '| Média | Présences | Jours présents | Série | Part | Engagement |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
    ...aggregate.standings.map(
      (o) =>
        `| ${o.handle} | ${o.appearances} | ${o.daysPresent} | ${o.longestStreak} | ` +
        `${pct(o.shareOfAppearances)} | ${integer(o.engagement)} |`,
    ),
  ].join('\n');

  const coverage = [
    `## Couverture`,
    '',
    `- Journées de collecte : ${aggregate.coverage.collectedDays}`,
    `- Présences relevées : ${aggregate.coverage.appearances}`,
    `- Journées incomplètes (moins de dix publications) : ${aggregate.coverage.daysShortOfTen}`,
    `- Part des trois premiers médias : ${pct(aggregate.concentration.top3Share)}`,
    `- Part des dix premiers médias : ${pct(aggregate.concentration.top10Share)}`,
  ].join('\n');

  const sections = [frontmatter, '', `# ${title}`, '', intro, '', coverage, '', standings];

  if (comparison) {
    const [before, after] = comparison.years;
    sections.push(
      '',
      `## Comparaison ${before} – ${after}`,
      '',
      comparison.sharedWindow.equalLength
        ? `Les deux années sont comparées sur la période que toutes deux couvrent, ` +
          `du 4 mars au 18 décembre : ${comparison.sharedWindow.daysBefore} journées de ` +
          `collecte en ${before} comme en ${after}. Des durées identiques, donc aucune ` +
          `pondération. Les rangs et les taux ci-dessous portent sur cette période, ` +
          `non sur les années entières décrites plus haut.`
        : `Les deux années sont comparées sur la période que toutes deux couvrent, ` +
          `du 4 mars au 18 décembre : ${comparison.sharedWindow.daysBefore} journées de ` +
          `collecte en ${before} contre ${comparison.sharedWindow.daysAfter} en ${after}. ` +
          `Les durées diffèrent : l'engagement par présence n'en dépend pas, et les rangs ` +
          `sont ceux de cette période, non des années entières décrites plus haut.`,
      '',
      `Période retenue : ${comparison.sharedWindow.from} – ${comparison.sharedWindow.to}.`,
      '',
      `- Engagement moyen par présence : ${integer(comparison.perAppearance.before)} → ` +
        `${integer(comparison.perAppearance.after)}`,
      `- Part des trois premiers médias : ${pct(comparison.concentration.before)} → ` +
        `${pct(comparison.concentration.after)}`,
      '',
      '| Média | Rang ' + before + ' | Rang ' + after + ' | Évolution |',
      '| --- | ---: | ---: | --- |',
      ...comparison.movements.map((m) => {
        const was = m.rankBefore ?? '—';
        const now = m.rankAfter ?? '—';
        const change =
          m.status === 'entered'
            ? 'entré'
            : m.status === 'left'
              ? 'sorti'
              : m.movement === 0
                ? 'stable'
                : m.movement! > 0
                  ? `+${m.movement}`
                  : String(m.movement);
        return `| ${m.handle} | ${was} | ${now} | ${change} |`;
      }),
    );
  }

  return `${sections.join('\n')}\n`;
};
