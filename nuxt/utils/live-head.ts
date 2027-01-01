import { t } from '@design-system/utils/i18n';
import { localeForList } from '@revue-de-presse/addresses';
import { liveUrlFor } from './addresses';
import { headTextFor } from './head-text';
import { PUBLISHER_LISTS, type PublisherListId } from './publisher-lists';

const labelOf = (list: PublisherListId): string =>
  PUBLISHER_LISTS.find(({ id }) => id === list)?.label ?? list;

export const liveHeadFor = (list: PublisherListId) => {
  const locale = localeForList(list);
  const canonical = liveUrlFor(list);
  const { title, meta } = headTextFor(
    t('live.title', { list: labelOf(list) }, locale),
    t('live.description', undefined, locale),
    canonical,
  );

  return {
    title,
    // A page whose content changes under the reader has nothing stable to
    // offer an index, and would compete with the dated page that settles the
    // same day. It is excluded from the sitemap for the same reason.
    meta: [...meta, { name: 'robots', content: 'noindex, follow' }],
    link: [{ rel: 'canonical', href: canonical }],
  };
};

/** The live title once the day has a leading publication to name. */
export const liveTitleWithHeadline = (list: PublisherListId, headline: string): string =>
  `${headline} — ${t('live.label', undefined, localeForList(list))}, ${labelOf(list)}`;
