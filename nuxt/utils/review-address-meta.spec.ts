// Each advertised address states what it shows. The lead names the thing the
// address is about and the tail repeats the review, so a result cut short
// keeps the part that distinguishes it — the convention the dated pages use.

import { describe, expect, it } from 'vitest';
import { reviewAddressDescription, reviewAddressTitle } from './review-address-meta';
import type { ReviewAddress } from './review-addresses';
import type { PublicationRecord } from './topic-publications';

const post = (handle: string, text: string, reposts = 1): PublicationRecord => ({
  handle,
  text,
  at: '2026-03-02T09:00:00.000Z',
  likes: 0,
  reposts,
});

const fr = (over: Partial<ReviewAddress> = {}): ReviewAddress => ({
  year: 2026,
  list: 'presse-francaise',
  ...over,
});

describe('what an advertised address says it is', () => {
  it('leaves the review itself exactly as it was', () => {
    expect(reviewAddressTitle(fr())).toBe('Revue de presse — l’année 2026');
  });

  it('names a week by the Monday it starts on', () => {
    const title = reviewAddressTitle(fr({ period: { grain: 'semaine', key: '2026-03-02' } }));
    expect(title).toContain('2 mars 2026');
    expect(title).toContain('Revue de presse — l’année 2026');
    expect(title.indexOf('mars')).toBeLessThan(title.indexOf('Revue de presse'));
  });

  it('names a month by its own name', () => {
    expect(reviewAddressTitle(fr({ period: { grain: 'mois', key: '2026-03' } }))).toContain(
      'mars 2026',
    );
  });

  it('names a keyword as the page calls one', () => {
    const title = reviewAddressTitle(fr({ tab: 'carte', opened: { kind: 'sujet', name: 'dessin' } }));
    expect(title).toContain('Mot-clef');
    expect(title).toContain('dessin');
  });

  it('names an investor as the page calls one', () => {
    const title = reviewAddressTitle(
      fr({ tab: 'carte', opened: { kind: 'detenteur', name: 'Vincent Bolloré' } }),
    );
    expect(title).toContain('Actionnaire');
    expect(title).toContain('Vincent Bolloré');
  });

  it('names an outlet by what it is', () => {
    expect(
      reviewAddressTitle(fr({ tab: 'carte', opened: { kind: 'presse', name: 'mediapart.fr' } })),
    ).toContain('mediapart.fr');
  });

  it('says the US edition in English', () => {
    const title = reviewAddressTitle({
      year: 2026,
      list: 'us',
      tab: 'sujets',
      opened: { kind: 'sujet', name: 'housing' },
    });
    expect(title).toContain('Posts tagged');
    expect(title).toContain('in review');
    expect(title).not.toContain('Publications');
  });

  it('carries the list the review is of', () => {
    expect(
      reviewAddressTitle(fr({ list: 'medias-societaires-coop-medias', tab: 'carte' })),
    ).toContain('2026');
  });
});

describe('what an advertised address describes', () => {
  it('describes the review itself as it always did', () => {
    expect(reviewAddressDescription(fr())).toContain('2026');
  });

  it('names the thing it is about, so two addresses never share a description', () => {
    const one = reviewAddressDescription(
      fr({ tab: 'carte', opened: { kind: 'sujet', name: 'dessin' } }),
    );
    const other = reviewAddressDescription(
      fr({ tab: 'carte', opened: { kind: 'sujet', name: 'prison' } }),
    );
    expect(one).toContain('dessin');
    expect(other).toContain('prison');
    expect(one).not.toBe(other);
  });

  it('distinguishes a week from the review it belongs to', () => {
    expect(reviewAddressDescription(fr({ period: { grain: 'semaine', key: '2026-03-02' } }))).not.toBe(
      reviewAddressDescription(fr()),
    );
  });

  it('counts one press in the US edition, which follows one list', () => {
    const us = (period: ReviewAddress['period']): string =>
      reviewAddressDescription({ year: 2026, list: 'us', period });

    expect(us({ grain: 'semaine', key: '2026-03-02' })).toBe(
      'The press in the week of March 2, 2026, as shared by US media on Bluesky.',
    );
    expect(us({ grain: 'mois', key: '2026-03' })).toBe(
      'The press in March 2026, as shared by US media on Bluesky.',
    );
  });

  it('distinguishes the publications of a keyword from the map of it', () => {
    const onMap = reviewAddressDescription(
      fr({ tab: 'carte', opened: { kind: 'sujet', name: 'dessin' } }),
    );
    const feed = reviewAddressDescription(
      fr({ tab: 'sujets', opened: { kind: 'sujet', name: 'dessin' } }),
    );
    expect(onMap).not.toBe(feed);
  });
});

describe('an investor addressed by id', () => {
  it('reads as the name, not the id', () => {
    const title = reviewAddressTitle(
      fr({ tab: 'carte', opened: { kind: 'detenteur', name: 'alain-weill' } }),
    );
    expect(title).toContain('Alain Weill');
    expect(title).not.toContain('alain-weill');
  });

  it('describes the name too', () => {
    expect(
      reviewAddressDescription(
        fr({ tab: 'carte', opened: { kind: 'detenteur', name: 'alain-weill' } }),
      ),
    ).toContain('Alain Weill');
  });
});

describe('an advertised address led by what it shows', () => {
  const week = { grain: 'semaine', key: '2026-03-02' } as const;

  it('leads a period with the words of the publication it is named after', () => {
    const lead = post('mediapart.fr', 'Le budget rejeté en commission', 9);
    const title = reviewAddressTitle(fr({ period: week }), lead);

    expect(title.startsWith('Le budget rejeté en commission')).toBe(true);
    expect(title).toContain('2 mars 2026');
    expect(title).toContain('Revue de presse — l’année 2026');
  });

  it('leads a keyword with the publication, keeping the keyword in the title', () => {
    const lead = post('lemonde.fr', 'La sécheresse gagne le bassin', 4);
    const title = reviewAddressTitle(
      fr({ tab: 'sujets', opened: { kind: 'sujet', name: 'eau' } }),
      lead,
    );

    expect(title.startsWith('La sécheresse gagne le bassin')).toBe(true);
    expect(title).toContain('eau');
  });

  it('says in the description which publication the view is led by', () => {
    const lead = post('mediapart.fr', 'Le budget rejeté en commission', 9);
    const description = reviewAddressDescription(fr({ period: week }), lead);

    expect(description).toContain('Le budget rejeté en commission');
  });

  it('says exactly what it said before when nothing is shown', () => {
    expect(reviewAddressTitle(fr({ period: week }), undefined)).toBe(
      reviewAddressTitle(fr({ period: week })),
    );
  });
});
