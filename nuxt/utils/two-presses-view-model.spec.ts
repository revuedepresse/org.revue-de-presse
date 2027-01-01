import { describe, expect, it } from 'vitest';
import { twoPressesViewModel } from './two-presses-view-model';
import { withPictures, type TwoPressesArtifact } from './two-presses-artifact';

const artifact: TwoPressesArtifact = {
  span: { from: '2025-03-10', to: '2026-11-02' },
  months: [],
  presses: [
    { list: 'presse-francaise', label: 'Médias français' },
    { list: 'medias-societaires-coop-medias', label: 'Coop-médias' },
  ],
  weeks: [
    {
      grain: 'week' as const,
      year: 2026,
      index: 45,
      start: '2026-11-02',
      sides: [
        {
          articles: [
            {
              handle: 'humanite.fr',
              text: 'Cnews expulsée',
              day: '2026-11-05',
              engagement: 1441,
              reposts: 441,
              likes: 1000,
              avatar: 'https://cdn.bsky.app/img/avatar/plain/did:plc:h/x@jpeg',
              uri: 'at://did:plc:abc/app.bsky.feed.post/3xyz',
            },
          ],
          articles_count: 70,
          engagement: 10685,
        },
        {
          articles: [
            {
              handle: 'bonpote.com',
              text: 'La pétition',
              day: '2026-11-05',
              engagement: 831,
              reposts: 231,
              likes: 600,
            },
          ],
          articles_count: 70,
          engagement: 7931,
        },
      ],
    },
    {
      grain: 'week' as const,
      year: 2025,
      index: 45,
      start: '2025-11-03',
      sides: [
        {
          articles: [
            {
              handle: 'afp.com',
              text: 'Un an plus tôt',
              day: '2025-11-05',
              engagement: 300,
              reposts: 100,
              likes: 200,
            },
          ],
          articles_count: 70,
          engagement: 5000,
        },
        { articles: [], articles_count: 0, engagement: 0 },
      ],
    },
  ],
};

describe('twoPressesViewModel — the review of one year', () => {
  const asked = twoPressesViewModel(artifact, { year: 2026 });

  it('walks the weeks of that year, and no others', () => {
    const years = asked.views[0]?.periods.map((period) => period.label) ?? [];
    expect(years.length).toBeGreaterThan(0);
    for (const label of years) expect(label).not.toContain('2025');
  });

  it('states the span it kept, not the span that was collected', () => {
    expect(asked.note).not.toContain('10 mars 2025');
  });

  it('reads the year asked for and nothing beside it', () => {
    const years = new Set(asked.views[0]?.periods.map((period) => period.label.slice(-4)));
    expect([...years]).toEqual(['2026']);
  });

  it('reads every year when no year is named', () => {
    const whole = twoPressesViewModel(artifact);
    expect(whole.views[0]?.periods.length).toBeGreaterThanOrEqual(
      asked.views[0]?.periods.length ?? 0,
    );
  });
});

describe('twoPressesViewModel', () => {
  it('hands each quote the card the daily review reads it on', () => {
    const quote = twoPressesViewModel(artifact).views[0]?.periods[0]?.sides[0]?.articles[0];
    expect(quote?.card).toMatchObject({
      authorHandle: 'humanite.fr',
      authorName: 'Humanite',
      authorAvatarUrl: 'https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:h/x@jpeg',
      body: 'Cnews expulsée',
      metrics: { replies: 0, reposts: 441, likes: 1000 },
    });
    expect(quote?.card.publishedAt.toLocaleDateString('fr-CA')).toBe('2026-11-05');
    // The record keeps the day a quote was published, never the hour: the
    // card is told so rather than printing midnight.
    expect(quote?.card.dayOnly).toBe(true);
    expect(quote?.card.publicationUrl).toBe(quote?.href);
    expect(quote?.card.id).toBeTruthy();
  });

  it('hands each quote the face of the outlet and the two counts', () => {
    const quote = twoPressesViewModel(artifact).views[0]?.periods[0]?.sides[0]?.articles[0];
    expect(quote?.avatar).toBe('https://cdn.bsky.app/img/avatar_thumbnail/plain/did:plc:h/x@jpeg');
    expect(quote?.reposts).toBe(441);
    expect(quote?.likes).toBe(1000);
  });

  const model = twoPressesViewModel(artifact);
  const weeks = model.views[0]!.periods;

  it('titles the page for the comparison, not for one grain', () => {
    expect(model.heading).toBe('Deux presses, côte à côte');
  });

  it('offers both grains, named for the reader', () => {
    expect(model.views.map((v) => [v.grain, v.label])).toEqual([
      ['week', 'Semaine'],
      ['month', 'Mois'],
    ]);
  });

  it('says in the note how far back the collection reaches', () => {
    expect(model.note).toContain('10 mars 2025 – 2 novembre 2026');
  });

  it('dates each week in words a reader recognises', () => {
    expect(weeks[0]?.label).toBe('semaine du 2 novembre 2026');
  });

  it('keeps the week number, which is how the year is navigated', () => {
    expect(weeks[0]?.index).toBe(45);
  });

  it('links each article to the post itself, where a reader can see the thread', () => {
    expect(weeks[0]?.sides[0]?.articles[0]?.href).toBe(
      'https://bsky.app/profile/did:plc:abc/post/3xyz',
    );
  });

  it('falls back to the day it ran when the post has no address of its own', () => {
    expect(weeks[0]?.sides[1]?.articles[0]?.href).toBe(
      '/fr-FR/2026-11-05/actualites-du-jeudi-5-novembre-2026',
    );
  });

  it('spells the counts the way the rest of the site does', () => {
    expect(weeks[0]?.sides[0]?.tally).toBe('10\u202f685 relais');
  });

  it('names each press world from the artifact, not from the page', () => {
    expect(weeks[0]?.sides.map((s) => s.label)).toEqual([
      'Médias français',
      'Coop-médias',
    ]);
  });

  it('says which world was relayed more that week', () => {
    expect(weeks[0]?.verdict).toBe('Médias français, +35 % de relais');
  });

  it('says plainly when a world published nothing that week', () => {
    const quiet = weeks.find((week) => week.sides.some((side) => side.articles.length === 0));
    expect(quiet?.sides.map((side) => side.tally)).toContain('rien de collecté');
  });

  it('scales each week against the loudest in the span, for the strip', () => {
    // 2026 w45 drew 10685 + 7931 = 18616; 2025 w45 drew 5000.
    expect(weeks[0]?.height).toBe(100);
    expect(weeks[1]?.height).toBe(27);
  });

  it('says which press led each week, so the strip can be read at a glance', () => {
    expect(weeks[0]?.leader).toBe(0);
    expect(weeks[1]?.leader).toBe(0);
  });

  it('titles each week mark with the week and what it drew', () => {
    expect(weeks[0]?.title).toBe('semaine du 2 novembre 2026 — 18\u202f616 relais');
  });
});

describe('the note under the heading says what a link does', () => {
  it('promises the post, since that is where a source line now goes', () => {
    const note = twoPressesViewModel(artifact).note;
    expect(note).toContain('Chaque citation renvoie au message d’origine');
    expect(note).not.toContain('renvoie au jour');
    // What a link does is its own line: run on from the span and the two
    // lists, it reads as a footnote to the sentence before it.
    expect(note).toMatch(/\.\nChaque citation renvoie/);
  });

  it('says the span and what a link does, and nothing else', () => {
    const note = twoPressesViewModel(artifact).note;
    // Neither list ever carries a title the other does, so saying they share
    // none states the obvious.
    expect(note).not.toContain('partagent aucun titre');
    expect(note.split('\n')).toHaveLength(2);
  });
});

describe('the sides carry the site’s name for the list, not the capture’s', () => {
  it('calls the lists Médias français and Coop-médias whatever the artifact says', () => {
    const stale = {
      ...artifact,
      presses: [
        { list: 'presse-francaise' as const, label: 'Presse établie' },
        { list: 'medias-societaires-coop-medias' as const, label: 'Presse indépendante' },
      ],
    };

    const view = twoPressesViewModel(stale, {});

    const names = view.views[0]!.periods[0]!.sides.map((side) => side.label);
    expect(names).toEqual(['Médias français', 'Coop-médias']);
  });
});

describe('the pictures of an article', () => {
  const picture = {
    thumb: 'https://cdn.bsky.app/img/feed_thumbnail/plain/did:plc:abc/bafypicture',
    full: 'https://cdn.bsky.app/img/feed_fullsize/plain/did:plc:abc/bafypicture',
    alt: 'un dessin',
    kind: 'picture' as const,
    width: 1077,
    height: 1263,
  };
  const pictured = withPictures(artifact, [
    { url: 'https://bsky.app/profile/did:plc:abc/post/3xyz', media: [picture] },
    { media: [picture] },
  ]);
  const cardsOf = (illustrationsBase?: string) =>
    twoPressesViewModel(pictured, { illustrationsBase }).views[0]!.periods.flatMap(({ sides }) =>
      sides.flatMap(({ articles }) => articles.map(({ card }) => card)),
    );

  it('reach its card, and no other', () => {
    const shown = cardsOf().filter(({ illustrations }) => illustrations !== undefined);

    expect(shown.map(({ authorHandle }) => authorHandle)).toEqual(['humanite.fr']);
    expect(shown[0]).toMatchObject({
      hasMedia: true,
      illustrations: [{ src: picture.thumb, alt: 'un dessin', width: 1077, height: 1263 }],
    });
  });

  it('are read from our own copies where there are some', () => {
    expect(cardsOf('/kept')[0]?.illustrations?.[0]?.src).toBe(
      '/kept/thumbnail/did:plc:abc/bafypicture.jpeg',
    );
  });

  it('are replaced, not kept, when they are recorded again', () => {
    expect(withPictures(pictured, [])).toEqual(artifact);
  });
});
