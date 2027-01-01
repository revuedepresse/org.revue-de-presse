// The <title> and <meta name="description"> of every page.
//
// They lived nowhere until now: useHead() set links only, so all 1 954 HTML
// addresses fell through to the defaults in nuxt.config.ts and shared one
// title and one description. Identical titles are how a search engine
// recognises duplicates, and a result whose snippet is the same as every
// other result gives a reader nothing to choose by — the archive was
// competing with itself on both counts.
//
// Everything here is a pure function of the address: the day, the list and
// the ranking, which is all the address names. Nothing reads the clock and
// nothing reads the day's posts, so the same URL yields the same title on
// every render, on the server and in the browser alike. Titles drawn from
// the day's publications would say more, but they have to be generated once
// and stored, not recomputed per request; these are what the address alone
// can promise.

import type { DayVariant, YearReviewVariant } from './addresses';
import { readableDate } from './markdown-digest';
import { t } from '@design-system/utils/i18n';
import { localeForList, readableMonth, type ArchiveMonth, type Locale } from '@revue-de-presse/addresses';
import { PUBLISHER_LISTS, slugForList, type PublisherListId, isDefaultList } from './publisher-lists';
import { DEFAULT_RANKING, RANKING_CHOICES, defaultRankingSlug } from './rankings';

// The list the site shows without ?liste=, and the ranking it applies without
// ?classement=. An address that does not name them is not describing them, so
// neither is the title.
const DEFAULT_RANKING_CHOICE = defaultRankingSlug(DEFAULT_RANKING);

const listLabel = (variant: DayVariant): string =>
  PUBLISHER_LISTS.find((l) => l.id === variant.list)?.label ?? variant.list;

const RANKING_WORDS: Record<string, Record<string, string>> = {
  'fr-FR': { 'fin-de-journee': 'fin de journée', 'premiere-mesure': 'première mesure' },
  // Noun phrases, because English reads them after "ranked by" as well as
  // alone in a title, and "ranked by end of day" names no quantity.
  'en-US': { 'fin-de-journee': 'end-of-day count', 'premiere-mesure': 'first count' },
};

const rankingLabel = (variant: DayVariant): string => {
  const locale = localeForList(variant.list);
  const id = variant.ranking ?? RANKING_CHOICES[0].id;
  return (
    RANKING_WORDS[locale]?.[id] ??
    (RANKING_CHOICES.find((c) => c.id === id)?.label ?? RANKING_CHOICES[0].label).toLowerCase()
  );
};

// The title the Markdown variant is advertised under, in the words of the
// edition advertising it.
const MARKDOWN_ALTERNATE_TITLE: Record<Locale, string> = {
  'fr-FR': 'Revue de presse — source Markdown',
  'en-US': 'Revue de presse — Markdown source',
};

export const markdownAlternateTitle = (locale: Locale): string =>
  MARKDOWN_ALTERNATE_TITLE[locale];

type Options = { home?: boolean };

// Only what this address says that the default one does not. A dated page
// read with the site's own list and ranking carries the day and nothing
// else, so the common case stays short enough to survive a search result.
const qualifiersOf = (variant: DayVariant): string[] => {
  const qualifiers: string[] = [];
  if (!isDefaultList(variant.list)) qualifiers.push(listLabel(variant));
  // Undefined and the default ranking are the same reading.
  if (variant.ranking !== undefined && variant.ranking !== DEFAULT_RANKING_CHOICE) {
    qualifiers.push(rankingLabel(variant));
  }
  return qualifiers;
};

export const titleFor = (variant: DayVariant, options: Options = {}): string => {
  if (options.home) return 'Revue de presse — top 10 quotidien des médias sur Bluesky';

  const locale = localeForList(variant.list);
  const base =
    locale === 'en-US'
      ? `Press review for ${readableDate(variant.day, locale)}`
      : `Revue de presse du ${readableDate(variant.day)}`;
  const qualifiers = qualifiersOf(variant);
  return qualifiers.length > 0 ? `${base} — ${qualifiers.join(', ')}` : base;
};

// The same title, led by the day's own headline. Nothing is taken away to
// make room: a search result that runs out of width drops the tail, and the
// tail is the part every other day's title repeats. The headline, which is
// the part worth reading, comes first and so always survives.
export const titleWithHeadline = (variant: DayVariant, headline: string): string =>
  `${headline} — ${titleFor(variant)}`;

export const descriptionFor = (variant: DayVariant, options: Options = {}): string => {
  // Deliberately no count. The page shows at most ten publications and often
  // ten, but a thin day shows fewer, and a description that promises a number
  // the page does not deliver is the same false claim as "les 10 plus
  // relayées" was. The wording is the site's own, so the description and the
  // Markdown digest describe the day the same way.
  const locale = localeForList(variant.list);
  const subject = `les publications de ${listLabel(variant)} parmi les plus relayées sur Bluesky`;
  const ranking = `classées par ${rankingLabel(variant)}`;

  if (options.home) return `Chaque jour, ${subject} la veille, ${ranking}.`;
  if (locale === 'en-US') {
    return `The ${listLabel(variant)} posts most shared on Bluesky on ${readableDate(variant.day, locale)}, ranked by ${rankingLabel(variant)}.`;
  }
  return `Les publications de ${listLabel(variant)} parmi les plus relayées sur Bluesky le ${readableDate(variant.day)}, ${ranking}.`;
};

// The pages that are not a day: they carry no date, so their title and
// description are fixed text rather than a function of the address. Keyed by
// the view each page declares in definePageMeta, so a new page gets its own
// title by declaring a view rather than by editing the layout.
type PageMeta = { title: string; description: string };

// The US edition reads in English and names itself in English, so its titles
// are not translations wearing the French site's name.
const STATIC_PAGE_META_EN_US: Partial<Record<string, PageMeta>> = {
  'newsletter-us': {
    title: 'The daily US media newsletter — US press review',
    description:
      'The US news posts most shared on Bluesky the day before, in your inbox every ' +
      'morning. One email a day, nothing else.',
  },
  legal: {
    title: 'Privacy policy — US press review',
    description:
      'What this site collects, what it receives from third-party platforms, how long ' +
      'any of it is kept, and how to ask for it to be deleted.',
  },
  terms: {
    title: 'Terms of use — US press review',
    description:
      'The terms this site is offered under: what it publishes, what you may reuse, ' +
      'and under what conditions.',
  },
  sitemap: {
    title: 'Site map — US press review',
    description:
      'Every section of the US edition: the day’s posts, the archive, the newsrooms ' +
      'we follow, and the legal notices.',
  },
  accessibility: {
    title: 'Accessibility — US press review',
    description:
      'Where this site stands on accessibility: what has been fixed, what is left to ' +
      'do, and how to report a problem.',
  },
  contact: {
    title: 'Contact us — US press review',
    description:
      'Write to the people behind this site: report a mistake, suggest a newsroom to ' +
      'follow, or ask how the ranking works.',
  },
  support: {
    title: 'Support us — US press review',
    description:
      'Support an independent, ad-free project that publishes the most shared news ' +
      'posts every day.',
  },
};

const STATIC_PAGE_META: Partial<Record<string, { title: string; description: string }>> = {
  legal: {
    // "Politique de confidentialité", not "Mentions légales": that is what
    // the page's own heading says, what the footer link promises, and what a
    // reviewer sent to verify the policy expects to read in the title bar.
    title: 'Politique de confidentialité — Revue de presse',
    description:
      'Les données que revue-de-presse.org collecte, celles reçues des plateformes ' +
      'tierces, leur conservation, et comment en demander la suppression.',
  },
  terms: {
    title: "Conditions d'utilisation — Revue de presse",
    description:
      "Les conditions d'utilisation de revue-de-presse.org : ce que le site publie, " +
      'ce que vous pouvez en reprendre, et à quelles conditions.',
  },
  sitemap: {
    title: 'Plan du site — Revue de presse',
    description:
      'Toutes les sections de revue-de-presse.org : les publications du jour, ' +
      'les journées archivées, les sources, la lettre et les mentions légales.',
  },
  accessibility: {
    title: 'Accessibilité — Revue de presse',
    description:
      "L'état de conformité au RGAA de revue-de-presse.org : ce qui a été corrigé, " +
      'ce qui reste à faire, et comment signaler un problème.',
  },
  contact: {
    title: 'Nous contacter — Revue de presse',
    description:
      "Écrire à l'équipe de revue-de-presse.org : signaler une erreur, proposer un média " +
      'à suivre, ou poser une question sur la méthode.',
  },
  support: {
    title: 'Nous soutenir — Revue de presse',
    description:
      'Soutenir revue-de-presse.org, un projet indépendant et sans publicité qui publie ' +
      'chaque jour les publications médias les plus relayées.',
  },
  sources: {
    title: 'Les médias suivis — Revue de presse',
    description:
      'La liste des médias dont les publications sont relevées chaque jour sur Bluesky, ' +
      'et les listes thématiques entre lesquelles le site permet de choisir.',
  },
  newsletter: {
    title: 'La lettre quotidienne — Revue de presse',
    description:
      'Recevoir chaque matin par e-mail les publications médias parmi les plus relayées ' +
      'sur Bluesky la veille. Une lettre par jour, rien d’autre.',
  },
  'newsletter-us': {
    title: 'La lettre quotidienne des médias américains — Revue de presse',
    description:
      'Recevoir chaque matin par e-mail les publications des médias américains parmi ' +
      'les plus relayées sur Bluesky la veille. Une lettre par jour, rien d’autre.',
  },
  'newsletter-coop-medias': {
    title: 'La lettre quotidienne Coop-médias — Revue de presse',
    description:
      'Recevoir chaque matin par e-mail les publications de Coop-médias parmi les plus ' +
      'relayées sur Bluesky la veille. Une lettre par jour, rien d’autre.',
  },
};

// The sources page, once per roster: each names different media.
const SOURCES_META: Record<PublisherListId, { title: string; description: string }> = {
  'presse-francaise': STATIC_PAGE_META.sources!,
  'medias-societaires-coop-medias': {
    title: 'Les médias suivis — Coop-médias — Revue de presse',
    description:
      'Les médias sociétaires de Coop-médias dont les publications Bluesky sont relevées ' +
      'chaque jour, et le registre dont cette liste est tirée.',
  },
  'presse-francaise-et-medias-societaires-coop-medias': {
    title: 'Les médias suivis — Médias français et Coop-médias — Revue de presse',
    description:
      'Les médias français et les sociétaires de Coop-médias réunis : tous les comptes ' +
      'Bluesky relevés chaque jour, chaque publication comptée une seule fois.',
  },
  // The US edition reads in English: its pages are not translations of the
  // French ones, they are the same work done for another press.
  'us': {
    title: 'The newsrooms we follow — US press review',
    description:
      'The US news organizations whose Bluesky posts are counted each day, and the ' +
      'ranking that decides which ten a day keeps.',
  },
};

// Undefined for 'main', the dated and home view: that one names a day, so its
// title comes from titleFor() rather than from a fixed string. The list
// matters only to the sources page, whose address names one.
export const staticPageMeta = (
  view: string | undefined,
  list: PublisherListId = 'presse-francaise',
  locale: Locale = 'fr-FR',
): { title: string; description: string } | undefined => {
  // The sources page is keyed by its roster rather than by the edition: the
  // address names a list, and the list already belongs to one edition.
  if (view === 'sources') return SOURCES_META[list];
  if (!view) return undefined;
  if (locale === 'en-US') return STATIC_PAGE_META_EN_US[view];

  return STATIC_PAGE_META[view];
};

const archiveWords = ({ month, list }: ArchiveMonth): Record<string, string> => ({
  month: readableMonth(month, localeForList(list)),
  list: PUBLISHER_LISTS.find((l) => l.id === list)?.label ?? list,
});

export const archiveTitleFor = (named: ArchiveMonth): string =>
  t(
    slugForList(named.list) === '' ? 'archive.meta.title' : 'archive.meta.title.list',
    archiveWords(named),
    localeForList(named.list),
  );

export const archiveDescriptionFor = (named: ArchiveMonth): string =>
  t('archive.meta.description', archiveWords(named), localeForList(named.list));

// The year review. Its address names a year and a list and nothing else — no
// ranking, because the review has only one — so these say exactly that much
// and, like everything above, are a pure function of the address.
export const yearReviewListLabel = (variant: YearReviewVariant): string =>
  PUBLISHER_LISTS.find((l) => l.id === variant.list)?.label ?? variant.list;

export const yearReviewTitleFor = (variant: YearReviewVariant): string => {
  const locale = localeForList(variant.list);
  const year = String(variant.year);
  // The French media are what the site shows without ?liste=, so an address
  // that does not name a list is not describing one.
  return isDefaultList(variant.list)
    ? t('year-review.meta.title', { year }, locale)
    : t('year-review.meta.title.list', { year, list: yearReviewListLabel(variant) }, locale);
};

export const yearReviewDescriptionFor = (variant: YearReviewVariant): string =>
  t(
    'year-review.meta.description',
    { year: String(variant.year), list: yearReviewListLabel(variant) },
    localeForList(variant.list),
  );
