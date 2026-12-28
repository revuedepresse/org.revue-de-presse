import { describe, expect, it } from 'vitest';
import {
  descriptionFor,
  markdownAlternateTitle,
  staticPageMeta,
  titleFor,
  titleWithHeadline,
  yearReviewDescriptionFor,
  yearReviewTitleFor,
} from './page-meta-text';
import type { DayVariant } from './addresses';

const day = (over: Partial<DayVariant> = {}): DayVariant => ({
  day: '2025-03-04',
  list: 'presse-francaise',
  ranking: 'fin-de-journee',
  ...over,
});

describe('titleFor', () => {
  it('names the day, so no two dated pages share a title', () => {
    expect(titleFor(day())).toBe('Revue de presse du mardi 4 mars 2025');
    expect(titleFor(day({ day: '2026-12-11' }))).toBe(
      'Revue de presse du vendredi 11 décembre 2026',
    );
  });

  it('names the publisher list, except the one the site shows by default', () => {
    expect(titleFor(day({ list: 'medias-societaires-coop-medias' }))).toBe(
      'Revue de presse du mardi 4 mars 2025 — Coop-médias',
    );
    expect(titleFor(day({ list: 'presse-francaise-et-medias-societaires-coop-medias' }))).toBe(
      'Revue de presse du mardi 4 mars 2025 — Médias français + Coop-médias',
    );
    expect(titleFor(day())).not.toContain('—');
  });

  it('names the ranking only when the address does', () => {
    expect(titleFor(day({ ranking: 'premiere-mesure' }))).toBe(
      'Revue de presse du mardi 4 mars 2025 — première mesure',
    );
    expect(titleFor(day())).not.toContain('journée');
  });

  it('names both when both differ from the default', () => {
    expect(titleFor(day({ list: 'medias-societaires-coop-medias', ranking: 'premiere-mesure' }))).toBe(
      'Revue de presse du mardi 4 mars 2025 — Coop-médias, première mesure',
    );
  });

  it('gives the home page a title of its own, never a dated one', () => {
    const home = titleFor(day(), { home: true });
    expect(home).toBe('Revue de presse — top 10 quotidien des médias sur Bluesky');
    expect(home).not.toContain('2025');
  });
});

describe('descriptionFor', () => {
  it('describes the day it shows, so no two dated pages share a description', () => {
    expect(descriptionFor(day())).toBe(
      'Les publications de Médias français parmi les plus relayées sur Bluesky ' +
        'le mardi 4 mars 2025, classées par fin de journée.',
    );
  });

  it('never claims a count it cannot guarantee', () => {
    expect(descriptionFor(day())).not.toMatch(/\b10\b/);
  });

  it('says "parmi les plus relayées", like the rest of the site', () => {
    expect(descriptionFor(day())).toContain('parmi les plus relayées');
    expect(descriptionFor(day())).not.toContain('les 10 publications les plus');
  });

  it('carries the list and the ranking', () => {
    const d = descriptionFor(day({ list: 'medias-societaires-coop-medias', ranking: 'premiere-mesure' }));
    expect(d).toContain('Coop-médias');
    expect(d).toContain('première mesure');
  });

  it('describes the home page as a daily habit, not as one day', () => {
    expect(descriptionFor(day(), { home: true })).toBe(
      'Chaque jour, les publications de Médias français parmi les plus relayées ' +
        'sur Bluesky la veille, classées par fin de journée.',
    );
  });

  it('stays within what a search result will show', () => {
    for (const list of ['presse-francaise', 'medias-societaires-coop-medias', 'presse-francaise-et-medias-societaires-coop-medias'] as const) {
      expect(descriptionFor(day({ list })).length).toBeLessThanOrEqual(160);
    }
  });
});

describe('staticPageMeta', () => {
  it('gives every non-dated view a title and a description of its own', () => {
    const views = [
      'legal', 'terms', 'contact', 'support',
      'sources', 'newsletter', 'newsletter-coop-medias',
    ] as const;
    const titles = views.map((v) => staticPageMeta(v)?.title);
    expect(titles.every((t) => typeof t === 'string' && t.length > 0)).toBe(true);
    expect(new Set(titles).size).toBe(views.length);
    for (const v of views) {
      const meta = staticPageMeta(v)!;
      expect(meta.description.length).toBeGreaterThan(40);
      expect(meta.description.length).toBeLessThanOrEqual(160);
    }
  });

  it('tells the three sources rosters apart', () => {
    const metas = (['presse-francaise', 'medias-societaires-coop-medias', 'presse-francaise-et-medias-societaires-coop-medias'] as const).map(
      (list) => staticPageMeta('sources', list)!,
    );
    expect(new Set(metas.map((m) => m.title)).size).toBe(3);
    expect(new Set(metas.map((m) => m.description)).size).toBe(3);
    for (const meta of metas) {
      expect(meta.description.length).toBeGreaterThan(40);
      expect(meta.description.length).toBeLessThanOrEqual(160);
      expect(meta.title.length).toBeLessThanOrEqual(70);
    }
  });

  it('names the list in the title of a roster that is not the default', () => {
    expect(staticPageMeta('sources', 'medias-societaires-coop-medias')!.title).toContain('Coop-médias');
    expect(staticPageMeta('sources', 'presse-francaise-et-medias-societaires-coop-medias')!.title).toContain('Coop-médias');
  });

  it('falls back to the French media roster', () => {
    expect(staticPageMeta('sources')).toEqual(staticPageMeta('sources', 'presse-francaise'));
  });

  it('leaves the dated view alone, which has a day to name', () => {
    expect(staticPageMeta('main')).toBeUndefined();
  });

  // The page's heading has always read "Politique de confidentialité" while
  // its title announced a legal notice. A reviewer sent to check that a
  // privacy policy exists reads the title first, and TikTok rejected the
  // link on 2026-12-13 as invalid. Say the same thing in both places.
  it('announces the privacy policy in the title of the page that is one', () => {
    const meta = staticPageMeta('legal')!;

    expect(meta.title).toContain('Politique de confidentialité');
    expect(meta.description).toMatch(/donn[ée]es/i);
  });
});

describe('titleWithHeadline', () => {
  it('leads with the day’s own headline and keeps the whole title behind it', () => {
    expect(titleWithHeadline(day({ day: '2026-12-11' }), 'Affaire Deranque : l’instruction demande')).toBe(
      'Affaire Deranque : l’instruction demande — Revue de presse du vendredi 11 décembre 2026',
    );
  });

  it('takes nothing away to make room', () => {
    const variant = day({ day: '2026-12-11' });
    expect(titleWithHeadline(variant, 'Gaza').endsWith(titleFor(variant))).toBe(true);
  });

  it('keeps a list the title already names', () => {
    const withList = day({ day: '2026-12-11', list: 'medias-societaires-coop-medias' });
    expect(titleWithHeadline(withList, 'Gaza')).toContain('Coop-médias');
  });
});

describe('a ranking left unspelled', () => {
  it('reads as the default, not as a qualifier', () => {
    expect(titleFor({ day: '2025-03-04', list: 'presse-francaise', ranking: undefined })).toBe(
      titleFor({ day: '2025-03-04', list: 'presse-francaise', ranking: 'fin-de-journee' }),
    );
    expect(titleFor({ day: '2025-03-04', list: 'presse-francaise', ranking: undefined })).toBe(
      'Revue de presse du mardi 4 mars 2025',
    );
    expect(descriptionFor({ day: '2025-03-04', list: 'presse-francaise', ranking: undefined })).toBe(
      descriptionFor({ day: '2025-03-04', list: 'presse-francaise', ranking: 'fin-de-journee' }),
    );
  });
});

// A page served at an address of its own in each edition needs a title of its
// own in each: the US edition ran on the French strings, so a reader who had
// just switched found the tab still reading "Politique de confidentialité".
describe('staticPageMeta reads in the edition it is asked for', () => {
  const VIEWS = ['legal', 'terms', 'sitemap', 'accessibility', 'contact', 'support',
    'newsletter-us'];

  it('answers in English for the US edition', () => {
    for (const view of VIEWS) {
      const meta = staticPageMeta(view, 'presse-francaise', 'en-US')!;
      expect(meta, view).toBeDefined();
      expect(meta.title, view).not.toMatch(/[éèàçù]/);
      expect(meta.description, view).not.toMatch(/[éèàçù]/);
    }
  });

  it('keeps the French edition on its own strings', () => {
    for (const view of VIEWS) {
      expect(staticPageMeta(view, 'presse-francaise', 'fr-FR')).toEqual(staticPageMeta(view));
    }
  });

  // An edition written for American readers spells as they do. These are the
  // forms the French-language habit reaches for; none of them is a word this
  // site needs in its British shape.
  it('spells the US edition the way its readers do', () => {
    const BRITISH = /\b(organisation|organisations|recognise|analyse|analysed|centre|behaviour|favourite)\b/i;
    for (const view of [...VIEWS, 'sources']) {
      const meta = staticPageMeta(view, view === 'sources' ? 'us' : 'presse-francaise', 'en-US');
      if (meta === undefined) continue;
      expect(meta.title, view).not.toMatch(BRITISH);
      expect(meta.description, view).not.toMatch(BRITISH);
    }
  });

  // The sentence a US reader is shown, in full: a ranking named after a
  // measurement has to read as a quantity once "ranked by" is in front of it.
  it('describes a US day in a sentence written for it', () => {
    expect(descriptionFor({ day: '2026-12-27', list: 'us' } as never)).toBe(
      'The US media posts most shared on Bluesky on Sunday, December 27, 2026, ' +
        'ranked by end-of-day count.',
    );
    expect(
      descriptionFor({ day: '2026-12-27', list: 'us', ranking: 'premiere-mesure' } as never),
    ).toBe(
      'The US media posts most shared on Bluesky on Sunday, December 27, 2026, ' +
        'ranked by first count.',
    );
  });

  it('gives each edition a different title for the same page', () => {
    for (const view of VIEWS) {
      expect(staticPageMeta(view, 'presse-francaise', 'en-US')!.title, view).not.toBe(
        staticPageMeta(view, 'presse-francaise', 'fr-FR')!.title,
      );
    }
  });
});

// The Markdown variant is advertised on every dated page and on each
// edition's home, so its title is read as often as the page's own.
describe('the title the Markdown variant is offered under', () => {
  it('reads in the language of the edition offering it', () => {
    expect(markdownAlternateTitle('fr-FR')).toBe('Revue de presse — source Markdown');
    expect(markdownAlternateTitle('en-US')).toBe('Revue de presse — Markdown source');
  });
});

describe('the year review', () => {
  it('names the year, and the list only when it is not the default', () => {
    expect(yearReviewTitleFor({ year: 2026, list: 'presse-francaise' })).toBe(
      'Revue de presse — l’année 2026',
    );
    expect(yearReviewTitleFor({ year: 2026, list: 'medias-societaires-coop-medias' })).toBe(
      'Revue de presse — l’année 2026 — Coop-médias',
    );
  });

  it('gives each year and list a description of its own', () => {
    const a = yearReviewDescriptionFor({ year: 2025, list: 'presse-francaise' });
    const b = yearReviewDescriptionFor({ year: 2026, list: 'presse-francaise' });
    const c = yearReviewDescriptionFor({ year: 2026, list: 'medias-societaires-coop-medias' });
    expect(new Set([a, b, c]).size).toBe(3);
    expect(a).toContain('2025');
  });

  it('promises no count, as the dated descriptions do not', () => {
    expect(yearReviewDescriptionFor({ year: 2026, list: 'presse-francaise' })).not.toMatch(/\b10\b/);
  });

  it('never mentions a ranking, because the review has only one', () => {
    expect(yearReviewTitleFor({ year: 2026, list: 'presse-francaise' })).not.toMatch(/journée|mesure/i);
    expect(yearReviewDescriptionFor({ year: 2026, list: 'presse-francaise' })).not.toMatch(/première mesure/i);
  });
});

describe('the year review head text', () => {
  it('names the year and the list, so six addresses do not compete on one title', () => {
    const fr = yearReviewTitleFor({ year: 2026, list: 'presse-francaise' });
    const coop = yearReviewTitleFor({ year: 2026, list: 'medias-societaires-coop-medias' });
    const prev = yearReviewTitleFor({ year: 2025, list: 'presse-francaise' });
    expect(new Set([fr, coop, prev]).size).toBe(3);
    expect(fr).toContain('2026');
    expect(coop).toContain('Coop-médias');
  });
});

describe('the review says its name in the edition it is read in', () => {
  // Shared to WhatsApp and Delta Chat, the US review announced itself as
  // "Revue de presse — l’année 2026 — US media" under an /en-US address.
  it('names the US review in English', () => {
    expect(yearReviewTitleFor({ year: 2026, list: 'us' })).toBe(
      'Revue de presse — 2026 in review — US media',
    );
  });

  it('describes it in English too', () => {
    const said = yearReviewDescriptionFor({ year: 2026, list: 'us' });

    expect(said).toContain('2026');
    expect(said).not.toMatch(/Les médias|palmarès|présences/);
  });

  it('leaves the French review in French', () => {
    expect(yearReviewTitleFor({ year: 2026, list: 'presse-francaise' })).toBe(
      'Revue de presse — l’année 2026',
    );
  });
});
