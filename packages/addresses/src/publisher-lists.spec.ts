import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PUBLISHER_LIST,
  isDefaultList,
  PUBLISHER_LISTS,
  firstDayOf,
  listFromSlug,
  publisherListFromQuery,
  slugForList,
  withinList,
  uidForList,
  listFromUid,
  PUBLISHER_LIST_IDS,
} from './publisher-lists';
import { PUBLISHER_LIST_UIDS } from './publisher-list-uids.generated';

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);

describe('publisher lists', () => {
  it('offers French media first, then Coop-médias, then both lists together, then the US edition', () => {
    expect(PUBLISHER_LISTS.map((l) => l.id)).toEqual(['presse-francaise', 'medias-societaires-coop-medias', 'presse-francaise-et-medias-societaires-coop-medias', 'us']);
    expect(PUBLISHER_LISTS[2]?.label).toBe('Médias français + Coop-médias');
  });

  it('reads the list from ?liste=, falling back to French media', () => {
    expect(publisherListFromQuery(undefined)).toBe('presse-francaise');
    expect(publisherListFromQuery('medias-societaires-coop-medias')).toBe('medias-societaires-coop-medias');
    expect(publisherListFromQuery('presse-francaise-et-medias-societaires-coop-medias')).toBe(
      'presse-francaise-et-medias-societaires-coop-medias',
    );
    expect(publisherListFromQuery('unknown')).toBe('presse-francaise');
    expect(publisherListFromQuery(['medias-societaires-coop-medias'])).toBe('presse-francaise');
  });

  it('starts each list on its first collected day', () => {
    expect(firstDayOf('presse-francaise')).toEqual(day(2025, 3, 4));
    expect(firstDayOf('medias-societaires-coop-medias')).toEqual(day(2025, 3, 4));
    expect(firstDayOf('presse-francaise-et-medias-societaires-coop-medias')).toEqual(day(2025, 3, 4));
    // The US list was published in December 2026, but it was not collected
    // from then: the backfill carried it over the same archive as the French
    // lists, and the API answers a full ten from 2025-03-04 — nothing on the
    // two days before. A list that declares a later day hides what it holds.
    expect(firstDayOf('us')).toEqual(day(2025, 3, 4));
  });

  it('offers the US list the days the backfill reached', () => {
    expect(withinList(day(2025, 3, 4), 'us')).toEqual(day(2025, 3, 4));
    expect(withinList(day(2026, 6, 1), 'us')).toEqual(day(2026, 6, 1));
    expect(withinList(day(2025, 1, 1), 'us')).toEqual(day(2025, 3, 4));
  });

  it('moves a day before the list began to the list first day', () => {
    expect(withinList(day(2025, 1, 1), 'medias-societaires-coop-medias')).toEqual(day(2025, 3, 4));
    expect(withinList(day(2026, 10, 1), 'medias-societaires-coop-medias')).toEqual(day(2026, 10, 1));
    expect(withinList(day(2025, 1, 1), 'presse-francaise')).toEqual(day(2025, 3, 4));
    expect(withinList(day(2025, 1, 1), 'presse-francaise-et-medias-societaires-coop-medias')).toEqual(day(2025, 3, 4));
  });

  it('keeps a day the list covers', () => {
    expect(withinList(day(2026, 10, 30), 'medias-societaires-coop-medias')).toEqual(day(2026, 10, 30));
    expect(withinList(day(2026, 10, 1), 'presse-francaise')).toEqual(day(2026, 10, 1));
  });
});

describe('list slugs', () => {
  it('gives every list but the French media a slug', () => {
    expect(slugForList('presse-francaise')).toBe('');
    expect(slugForList('medias-societaires-coop-medias')).toBe('medias-societaires-coop-medias');
    expect(slugForList('presse-francaise-et-medias-societaires-coop-medias')).toBe('presse-francaise-et-medias-societaires-coop-medias');
  });

  it('reads a list back from its slug, rejecting anything else', () => {
    expect(listFromSlug('medias-societaires-coop-medias')).toBe('medias-societaires-coop-medias');
    expect(listFromSlug('presse-francaise-et-medias-societaires-coop-medias')).toBe('presse-francaise-et-medias-societaires-coop-medias');
    expect(listFromSlug('fr-coop-medias')).toBeUndefined();
    expect(listFromSlug('')).toBeUndefined();
    expect(listFromSlug('presse-francaise')).toBeUndefined();
  });
});

describe('reading a list from a query', () => {
  it('accepts the slug as well as the id', () => {
    expect(publisherListFromQuery('presse-francaise-et-medias-societaires-coop-medias')).toBe('presse-francaise-et-medias-societaires-coop-medias');
    expect(publisherListFromQuery('presse-francaise-et-medias-societaires-coop-medias')).toBe(
      'presse-francaise-et-medias-societaires-coop-medias',
    );
    expect(publisherListFromQuery('medias-societaires-coop-medias')).toBe('medias-societaires-coop-medias');
  });

  it('still falls back to the French media for anything else', () => {
    expect(publisherListFromQuery('nope')).toBe('presse-francaise');
    expect(publisherListFromQuery(undefined)).toBe('presse-francaise');
  });
});

describe('uidForList', () => {
  it('gives every list a uid of its own', () => {
    const uids = PUBLISHER_LIST_IDS.map((id) => uidForList(id));

    expect(new Set(uids).size).toBe(PUBLISHER_LIST_IDS.length);
    for (const uid of uids) {
      expect(uid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    }
  });

  it('names the uids the API mints, which are the contract between them', () => {
    expect(uidForList('fr')).toBe('dbde0e4b-0635-44a6-a7ed-9968b32beb42');
    expect(uidForList('medias-societaires-coop-medias')).toBe('fa641b2b-b947-44af-9c81-cc6048fcd841');
    expect(uidForList('fr-coop-medias')).toBe('143e7a63-8872-4c0d-8482-bdd1f6c60d45');
  });

  it('reads the uid the API answered, not one typed into this file', () => {
    for (const id of PUBLISHER_LIST_IDS) {
      expect(uidForList(id)).toBe(PUBLISHER_LIST_UIDS[id]);
    }
  });

  it('has a uid for every list this site declares', () => {
    expect(Object.keys(PUBLISHER_LIST_UIDS).sort()).toEqual([...PUBLISHER_LIST_IDS].sort());
  });

  it('reads a uid back to the list it names, as the API does', () => {
    for (const id of PUBLISHER_LIST_IDS) {
      expect(listFromUid(uidForList(id))).toBe(id);
    }
  });

  it('reads back nothing for a uid no list has', () => {
    expect(listFromUid('00000000-0000-4000-8000-000000000000')).toBeUndefined();
    expect(listFromUid('')).toBeUndefined();
    expect(listFromUid('medias-societaires-coop-medias')).toBeUndefined();
  });

  it('is not the slug a reader sees, nor the id an address used to carry', () => {
    for (const id of PUBLISHER_LIST_IDS) {
      expect(uidForList(id)).not.toBe(id);
      expect(uidForList(id)).not.toBe(slugForList(id));
    }
  });
});

describe('naming', () => {
  it('names each list the way its address does, so there is one spelling', () => {
    for (const list of PUBLISHER_LISTS) {
      if (list.slug !== '') expect(list.id).toBe(list.slug);
    }
  });

  it('still answers to the spellings published links and cron jobs carry', () => {
    expect(publisherListFromQuery('fr')).toBe('presse-francaise');
    expect(publisherListFromQuery('fr-coop-medias')).toBe('presse-francaise-et-medias-societaires-coop-medias');
    expect(uidForList('fr')).toBe(uidForList('presse-francaise'));
    expect(uidForList('fr-coop-medias')).toBe(
      uidForList('presse-francaise-et-medias-societaires-coop-medias'),
    );
  });
});

describe('addresses that were published under an older spelling', () => {
  it('reads a retired slug back to the list it still names', () => {
    expect(listFromSlug('medias-societaires-coop-medias')).toBe('medias-societaires-coop-medias');
    expect(listFromSlug('presse-francaise-et-medias-societaires-coop-medias')).toBe(
      'presse-francaise-et-medias-societaires-coop-medias',
    );
  });

  it('never advertises a retired slug as the one a list has now', () => {
    const slugs = PUBLISHER_LISTS.map((list) => list.slug);

    expect(slugs).not.toContain('coop-medias');
    expect(slugs).not.toContain('medias-francais-et-coop-medias');
  });

  it('still answers to every id a link, a cron job or a state file carries', () => {
    for (const [was, now] of [
      ['fr', 'presse-francaise'],
      ['medias-societaires-coop-medias', 'medias-societaires-coop-medias'],
      ['fr-coop-medias', 'presse-francaise-et-medias-societaires-coop-medias'],
      ['presse-francaise', 'presse-francaise'],
      ['presse-francaise-et-medias-societaires-coop-medias', 'presse-francaise-et-medias-societaires-coop-medias'],
    ] as const) {
      expect(publisherListFromQuery(was)).toBe(now);
    }
  });
});

describe('the default list', () => {
  it('is the one an address spells by leaving it out', () => {
    expect(slugForList(DEFAULT_PUBLISHER_LIST)).toBe('');
  });

  it('gives each edition exactly one list addressed by saying nothing', () => {
    // Two editions each have a default. What keeps their addresses apart is
    // the edition prefix, so the invariant is one empty slug per edition and
    // not one across the site.
    const byLocale = new Map<string, number>();
    for (const list of PUBLISHER_LISTS.filter((candidate) => candidate.slug === '')) {
      byLocale.set(list.locale, (byLocale.get(list.locale) ?? 0) + 1);
    }
    expect([...byLocale.values()]).toEqual(byLocale.size > 0 ? Array(byLocale.size).fill(1) : []);
    expect(byLocale.size).toBe(new Set(PUBLISHER_LISTS.map((l) => l.locale)).size);
  });

  it('recognises the default, and only the default', () => {
    expect(isDefaultList(DEFAULT_PUBLISHER_LIST)).toBe(true);

    for (const id of PUBLISHER_LIST_IDS.filter((candidate) => candidate !== DEFAULT_PUBLISHER_LIST)) {
      expect(isDefaultList(id)).toBe(false);
    }
  });

  it('answers for a name that arrives under an older spelling', () => {
    expect(isDefaultList('fr')).toBe(true);
    expect(isDefaultList('coop-medias')).toBe(false);
  });
});
