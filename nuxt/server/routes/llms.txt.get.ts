// /llms.txt — what the agent-readiness conventions call a site index for LLMs.
//
// Curated, not an enumeration. The specification is explicit about the failure
// mode: "Treating it like a sitemap and listing every URL. The point is
// curation." So this names the published lists, their feeds, yesterday's Markdown
// digest for each, and the address pattern for the archive — not the ~650 days
// the sitemap already carries.
//
// A route rather than a file in public/ because it names yesterday's digest,
// which a static file would get wrong by one day forever.

import { defineEventHandler, setResponseHeader } from 'h3';
import { SITE_ORIGIN, markdownPathFor } from '../../utils/addresses';
import {
  DEFAULT_LOCALE,
  editionRoot,
  isPublished,
  listsForLocale,
  localeForList,
  pathForPage,
  publishedLists,
  rankingLabelIn,
  rankingSegment,
  segmentsFor,
  usEditionEnabled,
  type Locale,
} from '@revue-de-presse/addresses';
import { DEFAULT_RANKING, RANKING_CHOICES, defaultRankingSlug } from '../../utils/rankings';

// The ranking an address omits, from the configured default, never restated.
const DEFAULT_SLUG = defaultRankingSlug(DEFAULT_RANKING);
import { formatYmd, yesterday } from '../../utils/dates';
import { publishedFeedSources } from '../../utils/feeds';
import { PUBLISHER_LISTS, type PublisherListId } from '../../utils/publisher-lists';
import { YEAR_REVIEWS } from '../../utils/year-reviews';
import { yearReviewMarkdownPathFor } from '../../utils/addresses';
import { KINDS, type Opened } from '../../utils/opened-in-address';
import { REVIEW_WORDS, reviewAddressPath } from '../../utils/review-path';

type Wording = {
  views: string;
  year: string;
  list: string;
  timeline: string;
  week: string;
  map: string;
  names: Partial<Record<Opened['kind'], string>>;
  drawn: string;
  example: string;
  all: string;
  day: string;
};

// A keyword both editions follow, in each one's word for it.
const EXAMPLE: Record<Locale, string> = { 'fr-FR': 'tribunal', 'en-US': 'court' };

const viewGrammar = (locale: Locale, said: Wording): string[] => {
  const { tabs, grains, kinds, arrangements, holdings } = REVIEW_WORDS[locale];
  const drawn = [...Object.values(arrangements), ...Object.values(holdings)];
  const colon = locale === 'fr-FR' ? ' :' : ':';
  const lists = listsForLocale(locale);
  const review = `${editionRoot(locale)}/${segmentsFor(locale).review}{${said.year}}`;
  const list = lists.length > 1 ? `[/{${said.list}}]` : '';
  const month = `{${said.year}-MM}`;
  const named = KINDS.flatMap((kind) => {
    const name = said.names[kind];
    return name === undefined ? [] : [`\`/${kinds[kind]}/{${name}}\``];
  });
  const first = lists[0]!.id;
  const example = reviewAddressPath({
    year: YEAR_REVIEWS.filter((entry) => entry.lists.includes(first)).at(-1)!.year,
    list: first,
    tab: 'sujets',
    opened: { kind: 'sujet', name: EXAMPLE[locale] },
  });

  return [
    `- ${said.views}${colon} \`${review}${list}/{${tabs.carte}|${tabs.sujets}}\``,
    `- ${said.timeline}${colon} \`/${tabs.chronologie}/${grains.semaine}/{${said.year}-MM-${said.day}}\`, \`/${tabs.chronologie}/${grains.mois}/${month}\`, ${said.week}`,
    `- ${said.map}${colon} ${named.join(', ')}`,
    `- ${said.drawn}${colon} ${drawn.map((word) => `\`/${tabs.carte}/${word}\``).join(', ')}`,
    `- ${said.example}${colon} ${SITE_ORIGIN}${example}`,
    `- ${said.all}${colon} ${SITE_ORIGIN}/sitemap.xml`,
  ];
};

export const renderLlmsTxt = (day: string): string => {
  // Only what the site publishes: an edition still behind its flag answers at
  // its own addresses, and naming them here would hand a crawler the very
  // index the sitemap and robots.txt withhold.
  const feeds = publishedFeedSources();
  const french = editionRoot(DEFAULT_LOCALE);
  // Each edition is described in its own words, under its own addresses: the
  // archive grammar, the list segments and the readings are all spelled
  // differently from one to the next.
  const frenchLists = listsForLocale(DEFAULT_LOCALE);
  const lists = frenchLists;
  const frenchDefault = frenchLists.find((list) => list.slug === '');
  const lines: string[] = [
    '# Revue de presse',
    '',
    '> Chaque jour, 10 publications des médias parmi les plus relayées sur Bluesky la veille.',
    `> Daily top 10 of ${isPublished('us') ? 'French and US' : 'French'} press publications from among the most relayed on Bluesky.`,
    '',
    `Base URL: ${SITE_ORIGIN}`,
    '',
    'Les pages datées sont disponibles en Markdown : ajoutez `.md` au chemin de la page.',
    'Every dated page has a Markdown variant: append `.md` to the page path.',
    '',
  ];

  for (const list of lists) {
    const feed = feeds.find((f) => f.list === list.id);
    lines.push(`## ${list.label}`, '');
    for (const choice of RANKING_CHOICES) {
      const path = markdownPathFor({ day, list: list.id, ranking: choice.id });
      lines.push(
        `- [Top 10 du ${day} — ${choice.label}](${path}): le classement de la veille, en Markdown.`,
      );
    }
    if (feed) lines.push(`- [Flux RSS — ${list.label}](${feed.path}): ${feed.description}`);
    lines.push('');
  }

  lines.push('## Revue de l’année', '');
  // As everywhere else here: a list whose edition is unpublished is not an
  // address to hand a crawler.
  const published = new Set(publishedLists().map((list) => list.id));
  // Each edition's retrospective is named in that edition's own words, under
  // its own heading: the US one was the last thing filed in French.
  const frenchOf = (lists: readonly PublisherListId[]): PublisherListId[] =>
    lists.filter((one) => published.has(one) && localeForList(one) === DEFAULT_LOCALE);

  for (const { year, lists } of YEAR_REVIEWS) {
    for (const list of frenchOf(lists)) {
      const label = PUBLISHER_LISTS.find((l) => l.id === list)?.label ?? list;
      lines.push(
        `- [L’année ${year} — ${label}](${yearReviewMarkdownPathFor({ year, list })}): ` +
          `palmarès annuel, couverture et comparaison avec l’année précédente, en Markdown.`,
      );
    }
  }
  lines.push('');
  if (usEditionEnabled()) {
    lines.push(
      ...viewGrammar(DEFAULT_LOCALE, {
        views: 'Motif des vues',
        year: 'AAAA',
        list: 'liste',
        timeline: 'Chronologie',
        week: 'la semaine nommée par son lundi',
        map: 'Carte et mots-clefs',
        names: { sujet: 'mot-clef', presse: 'domaine', detenteur: 'actionnaire' },
        drawn: 'Disposition de la carte',
        example: 'Exemple',
        all: 'Toutes les vues publiées, mot-clef par mot-clef',
        day: 'JJ',
      }),
      '- Chaque vue est une adresse à part entière : elle se partage et se cite comme telle.',
    );
  }
  lines.push(
    '',
    'Agrégats seulement : ni texte ni identifiant de publication. Une seule mesure, `end-of-day`.',
    '',
  );

  lines.push(
    '## Archives',
    '',
    '- [Plan du site](/sitemap.xml): toutes les journées, HTML et Markdown, depuis mars 2025.',
    `- Motif des adresses : \`${french}/{AAAA-MM-JJ}/actualites-du-{date-en-francais}[/{liste}][/{classement}][.md]\``,
    `- Listes : \`${frenchLists.filter((l) => l.slug !== '').map((l) => l.slug).join('|')}\`, omise pour ${frenchDefault?.label ?? ''}`,
    `- Classements : \`${RANKING_CHOICES.filter((c) => c.id !== DEFAULT_SLUG).map((c) => c.id).join('|')}\`, omis pour ${(RANKING_CHOICES.find((c) => c.id === DEFAULT_SLUG) ?? RANKING_CHOICES[0]).label.toLowerCase()}`,
    '- Un segment inconnu répond 404 ; les anciennes adresses `?liste=`/`?classement=` redirigent en 301.',
    '',
    '## À propos',
    '',
    `- [Sources des brèves](${pathForPage('sources', DEFAULT_LOCALE)}): les comptes Bluesky suivis pour chaque liste.`,
    `- Motif des adresses : \`${pathForPage('sources', DEFAULT_LOCALE)}[/{liste}]\`, mêmes segments de liste que les journées, sans classement.`,
    `- [Politique de confidentialité](${pathForPage('legal', DEFAULT_LOCALE)}): les données collectées, celles reçues des plateformes tierces, et comment en demander la suppression.`,
    `- [Conditions d'utilisation](${pathForPage('terms', DEFAULT_LOCALE)}): le texte des publications appartient aux médias qui les ont publiées.`,
    '',
    '## Réutilisation',
    '',
    "- La consultation, la citation et les usages non commerciaux sont libres : c'est à cela que servent ces fichiers.",
    '- La fouille de textes et de données à des fins commerciales, entraînement de modèles compris, est réservée sur la sélection quotidienne (son choix, son classement, ses mesures).',
    `- [Réservation lisible par machine](/.well-known/tdmrep.json) (TDM Reservation Protocol) et [conditions complètes](${pathForPage('terms', DEFAULT_LOCALE)}).`,
    "- L'éditeur ne peut rien autoriser sur le texte des publications citées : ces droits sont ceux des médias qui les ont publiées.",
    '',
  );

  for (const list of listsForLocale('en-US')) {
    if (!isPublished(list.id)) continue;
    const feed = feeds.find((candidate) => candidate.list === list.id);
    const segments = segmentsFor('en-US');
    const root = editionRoot('en-US');
    lines.push(`## ${list.label}`, '');
    for (const choice of RANKING_CHOICES) {
      const path = markdownPathFor({ day, list: list.id, ranking: choice.id });
      lines.push(
        `- [Top 10 for ${day} — ${rankingLabelIn(choice.id, 'en-US')}](${path}): yesterday's ranking, in Markdown.`,
      );
    }
    if (feed) lines.push(`- [RSS feed — ${list.label}](${feed.path}): ${feed.description}`);
    lines.push(
      '',
      `## ${list.label} — archives`,
      '',
      `- Address pattern: \`${root}/{YYYY-MM-DD}/${segments.highlights}{date-in-english}[/{ranking}][.md]\``,
      `- Rankings: \`${RANKING_CHOICES.filter((c) => c.id !== DEFAULT_SLUG).map((c) => rankingSegment(c.id, 'en-US')).join('|')}\`, omitted for ${rankingLabelIn(DEFAULT_SLUG, 'en-US').toLowerCase()}`,
      '- An unknown segment answers 404.',
      `- [Sources](${pathForPage('sources', 'en-US')}): the Bluesky accounts followed for this list.`,
      `- [Legal notice](${pathForPage('legal', 'en-US')}): what is collected, what comes from third-party platforms, and how to ask for its deletion.`,
      `- [Terms of use](${pathForPage('terms', 'en-US')}): the text of each publication belongs to the news organization that published it.`,
      '',
    );

    // The retrospective, in this edition's own words and under its own
    // heading: it was the one thing left filed in French.
    const retrospectives = YEAR_REVIEWS.filter((entry) => entry.lists.includes(list.id));
    if (retrospectives.length === 0) continue;

    lines.push(`## ${list.label} — year in review`, '');
    for (const { year } of retrospectives) {
      lines.push(
        `- [${year} in review — ${list.label}](${yearReviewMarkdownPathFor({ year, list: list.id })}): ` +
          `the year's ranking, coverage and comparison with the year before, in Markdown.`,
      );
    }
    lines.push(
      '',
      ...viewGrammar(list.locale, {
        views: 'Views',
        year: 'YYYY',
        list: 'list',
        timeline: 'Timeline',
        week: 'a week named by its Monday',
        map: 'Map and keywords',
        names: { sujet: 'keyword', presse: 'domain' },
        drawn: 'Arrangement of the map',
        example: 'Example',
        all: 'Every published view, keyword by keyword',
        day: 'DD',
      }),
      '- Each view is an address in its own right: it can be shared and cited as one.',
      '',
      'Aggregates only: no text and no publication identifier. One measure, `end-of-day`.',
      '',
    );
  }

  return lines.join('\n');
};

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'text/markdown; charset=utf-8');
  setResponseHeader(event, 'cache-control', 'public, max-age=900, s-maxage=900');
  return renderLlmsTxt(formatYmd(yesterday()));
});
