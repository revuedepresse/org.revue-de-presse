import { describe, expect, it } from 'vitest';
import { twoPressesViewModel } from './two-presses-view-model';
import type { TwoPressesArtifact } from './two-presses-artifact';

const artifact: TwoPressesArtifact = {
  span: { from: '2025-03-10', to: '2026-11-02' },
  presses: [
    { list: 'fr', label: 'Presse établie' },
    { list: 'coop-medias', label: 'Presse indépendante' },
  ],
  weeks: [
    {
      year: 2026,
      week: 45,
      monday: '2026-11-02',
      sides: [
        {
          articles: [
            { handle: 'humanite.fr', text: 'Cnews expulsée', day: '2026-11-05', engagement: 1441 },
          ],
          articles_count: 70,
          engagement: 10685,
        },
        {
          articles: [
            { handle: 'bonpote.com', text: 'La pétition', day: '2026-11-04', engagement: 831 },
          ],
          articles_count: 70,
          engagement: 7931,
        },
      ],
    },
    {
      year: 2025,
      week: 45,
      monday: '2025-11-03',
      sides: [
        {
          articles: [
            { handle: 'afp.com', text: 'Un an plus tôt', day: '2025-11-05', engagement: 300 },
          ],
          articles_count: 70,
          engagement: 5000,
        },
        { articles: [], articles_count: 0, engagement: 0 },
      ],
    },
  ],
};

describe('twoPressesViewModel', () => {
  const model = twoPressesViewModel(artifact);

  it('titles the page for the comparison, not for one year', () => {
    expect(model.heading).toBe('Deux presses, semaine par semaine');
  });

  it('says in the note how far back the collection reaches', () => {
    expect(model.note).toContain('10 mars 2025 – 2 novembre 2026');
  });

  it('dates each week in words a reader recognises', () => {
    expect(model.weeks[0]?.label).toBe('semaine du 2 novembre 2026');
  });

  it('keeps the week number, which is how the year is navigated', () => {
    expect(model.weeks[0]?.week).toBe(45);
  });

  it('links each article to the day it ran', () => {
    expect(model.weeks[0]?.sides[0]?.articles[0]?.href).toBe(
      '/2026-11-05/actualites-du-jeudi-5-novembre-2026',
    );
  });

  it('spells the counts the way the rest of the site does', () => {
    expect(model.weeks[0]?.sides[0]?.tally).toBe('70 articles, 10\u202f685 relais');
  });

  it('names each press world from the artifact, not from the page', () => {
    expect(model.weeks[0]?.sides.map((s) => s.label)).toEqual([
      'Presse établie',
      'Presse indépendante',
    ]);
  });

  it('says which world was relayed more that week', () => {
    expect(model.weeks[0]?.verdict).toBe('Presse établie, +35 % de relais');
  });

  it('pairs a week with the same ISO week a year earlier', () => {
    expect(model.weeks[0]?.echo?.label).toBe('la même semaine en 2025');
    expect(model.weeks[0]?.echo?.sides[0]?.articles[0]?.handle).toBe('afp.com');
  });

  it('says plainly when a world published nothing that week', () => {
    expect(model.weeks[0]?.echo?.sides[1]?.tally).toBe('rien de collecté');
  });

  it('gives the earliest year no echo, there being nothing behind it', () => {
    expect(model.weeks[1]?.echo).toBeUndefined();
  });

  it('scales each week against the loudest in the span, for the strip', () => {
    // 2026 w45 drew 10685 + 7931 = 18616; 2025 w45 drew 5000.
    expect(model.weeks[0]?.height).toBe(100);
    expect(model.weeks[1]?.height).toBe(27);
  });

  it('says which press led each week, so the strip can be read at a glance', () => {
    expect(model.weeks[0]?.leader).toBe(0);
    expect(model.weeks[1]?.leader).toBe(0);
  });

  it('titles each week mark with the week and what it drew', () => {
    expect(model.weeks[0]?.title).toBe('semaine du 2 novembre 2026 — 18\u202f616 relais');
  });
});
