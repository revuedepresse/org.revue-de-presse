// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import TopicMapTable from '../../src/components/TopicMapTable.vue';

const row = (id: number, label: string) => ({
  id,
  label,
  articles: 7,
  carriers: 1,
  share: 0.5,
  delta: 2,
  direction: 'up' as const,
  years: [
    { year: 2025, articles: 2 },
    { year: 2026, articles: 5 },
  ],
  outlets: [{ handle: 'arretsurimages.net', articles: 7 }],
  othersArticles: 0,
});

const rows = [row(1, 'justice'), row(2, 'police')];

const table = () =>
  mount(TopicMapTable, {
    props: {
      figureId: 'carte',
      caption: 'Les mots-clefs',
      years: [2025, 2026],
      rows,
      groups: [
        {
          id: 1,
          label: 'Justice et police',
          articles: 14,
          years: [
            { year: 2025, articles: 4 },
            { year: 2026, articles: 10 },
          ],
          direction: 'up' as const,
          delta: 6,
          share: 1,
          rows,
        },
      ],
      locale: 'fr-FR' as const,
    },
  });

const search = (page: ReturnType<typeof table>) => page.get('[data-test="subject-search"]');

const named = (page: ReturnType<typeof table>): string[] =>
  page.findAll('[data-test="subject-name"]').map((name) => name.text());

describe('searching the table reaches the keywords a family holds folded', () => {
  it('shows the keyword a folded family carries', async () => {
    const page = table();
    // Families open folded: fifty keywords under a dozen names read as the
    // dozen. Nothing of the keywords is on screen to begin with.
    expect(named(page)).toEqual([]);

    await search(page).setValue('police');

    expect(named(page)).toEqual(['police']);
  });

  it('says the family is open while the search holds it open', async () => {
    const page = table();
    await search(page).setValue('police');

    expect(page.get('[data-test="fold-family"]').attributes('aria-expanded')).toBe('true');
  });

  it('folds it back when the search is cleared', async () => {
    const page = table();
    await search(page).setValue('police');
    await search(page).setValue('');

    expect(named(page)).toEqual([]);
  });

  it('leaves a family a reader opened open', async () => {
    const page = table();
    await page.get('[data-test="fold-family"]').trigger('click');
    await search(page).setValue('police');
    await search(page).setValue('');

    expect(named(page)).toEqual(['justice', 'police']);
  });
});
