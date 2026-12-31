import { describe, expect, it } from 'vitest';
import { yearThemesViewModel } from './year-themes-view-model';
import type { YearThemes } from './year-themes-artifact';

const themes = (): YearThemes => ({
  years: [2025, 2026],
  lists: [
    {
      list: 'presse-francaise',
      themes: [
        {
          topic: 'Conflit Gaza / Proche-Orient',
          years: [
            {
              year: 2025,
              engagement: 54_310,
              articles: 120,
              headline: {
                text: 'Ce que 2025 a le plus relayé.',
                handle: 'lemonde.fr',
                day: '2025-06-16',
                engagement: 900,
              },
            },
            {
              year: 2026,
              engagement: 29_263,
              articles: 80,
              headline: {
                text: 'Ce que 2026 a le plus relayé.',
                handle: 'humanite.fr',
                day: '2026-06-15',
                engagement: 400,
              },
            },
          ],
        },
        {
          topic: 'Justice / Enquêtes / Affaires',
          years: [
            { year: 2025, engagement: 91_482, articles: 200 },
            { year: 2026, engagement: 92_762, articles: 210 },
          ],
        },
        {
          topic: 'Seul en 2026',
          years: [
            { year: 2025, engagement: 0, articles: 0 },
            { year: 2026, engagement: 5_000, articles: 10 },
          ],
        },
      ],
    },
  ],
});

const vm = () => yearThemesViewModel(themes(), { year: 2026, list: 'presse-francaise' });

describe('yearThemesViewModel', () => {
  it('makes one card per theme', () => {
    expect(vm()?.cards).toHaveLength(3);
  });

  it('asks which year relayed the theme more, by name', () => {
    const card = vm()?.cards[0];
    expect(card?.question).toBe('Quelle année a le plus relayé ce thème ?');
    expect(card?.choices.map((c) => c.label)).toEqual(['2025', '2026']);
  });

  it('knows which choice is right', () => {
    const [gaza, justice] = vm()?.cards ?? [];
    expect(gaza?.choices.find((c) => c.correct)?.label).toBe('2025');
    expect(justice?.answer).toBe('level');
  });

  it('accepts either year when the two are level', () => {
    // 91 482 against 92 762 is 1.4 % apart: no honest answer is wrong.
    const justice = vm()?.cards[1];
    expect(justice?.choices.every((c) => c.correct)).toBe(true);
  });

  it('gives each side its number, its bar and the verdict in words', () => {
    const gaza = vm()?.cards[0];
    expect(gaza?.sides[0]?.count).toBe('54\u202f310');
    expect(gaza?.sides[0]?.width).toBe(100);
    expect(gaza?.sides[1]?.width).toBe(54);
    expect(gaza?.verdict).toBe('+86 % en 2025');
  });

  it('carries each year’s own most relayed article, linked to its day', () => {
    const gaza = vm()?.cards[0];
    expect(gaza?.sides[0]?.headline?.quote).toContain('Ce que 2025 a le plus relayé');
    expect(gaza?.sides[0]?.headline?.source).toBe('— lemonde.fr');
    expect(gaza?.sides[0]?.headline?.href).toContain('/2025-06-16/actualites-du-');
  });

  it('says plainly when a theme belongs to one year alone', () => {
    const only = vm()?.cards[2];
    expect(only?.verdict).toBe('absent en 2025');
    expect(only?.sides[0]?.count).toBe('0');
  });

  it('numbers the cards so a reader knows how far through they are', () => {
    expect(vm()?.cards[0]?.position).toBe('1 / 3');
    expect(vm()?.cards[2]?.position).toBe('3 / 3');
  });

  it('is nothing when the list was never collected', () => {
    expect(yearThemesViewModel({ years: [2025, 2026], lists: [] }, { year: 2026, list: 'presse-francaise' }))
      .toBeUndefined();
  });
});
