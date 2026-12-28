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
  listsForLocale,
  pathForPage,
  publishedLists,
} from '@revue-de-presse/addresses';
import { DEFAULT_RANKING, RANKING_CHOICES, defaultRankingSlug } from '../../utils/rankings';

// The ranking an address omits, from the configured default, never restated.
const DEFAULT_SLUG = defaultRankingSlug(DEFAULT_RANKING);
import { formatYmd, yesterday } from '../../utils/dates';
import { publishedFeedSources } from '../../utils/feeds';
import { PUBLISHER_LISTS } from '../../utils/publisher-lists';
import { YEAR_REVIEWS } from '../../utils/year-reviews';
import { yearReviewMarkdownPathFor } from '../../utils/addresses';

export const renderLlmsTxt = (day: string): string => {
  // Only what the site publishes: an edition still behind its flag answers at
  // its own addresses, and naming them here would hand a crawler the very
  // index the sitemap and robots.txt withhold.
  const lists = publishedLists();
  const feeds = publishedFeedSources();
  const french = editionRoot(DEFAULT_LOCALE);
  // The archive grammar below is the French edition's: its own words, its own
  // list segments. Another edition spells all three differently.
  const frenchLists = listsForLocale(DEFAULT_LOCALE);
  const frenchDefault = frenchLists.find((list) => list.slug === '');
  const lines: string[] = [
    '# Revue de presse',
    '',
    '> Chaque jour, 10 publications des médias parmi les plus relayées sur Bluesky la veille.',
    '> Daily top 10 of French press publications from among the most relayed on Bluesky.',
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
  for (const { year, lists } of YEAR_REVIEWS) {
    for (const list of lists.filter((one) => published.has(one))) {
      const label = PUBLISHER_LISTS.find((l) => l.id === list)?.label ?? list;
      lines.push(
        `- [L’année ${year} — ${label}](${yearReviewMarkdownPathFor({ year, list })}): ` +
          `palmarès annuel, couverture et comparaison avec l’année précédente, en Markdown.`,
      );
    }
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

  return lines.join('\n');
};

export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'text/markdown; charset=utf-8');
  setResponseHeader(event, 'cache-control', 'public, max-age=900, s-maxage=900');
  return renderLlmsTxt(formatYmd(yesterday()));
});
