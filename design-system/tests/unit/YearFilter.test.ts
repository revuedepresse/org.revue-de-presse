// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import YearFilter from '../../src/components/YearFilter.vue';

const props = { years: [2025, 2026] as [number, number], legend: 'Année' };

describe('YearFilter — one year, the other, or both', () => {
  it('offers both years and the pair of them, as one choice', () => {
    const page = mount(YearFilter, { props });
    const choices = page.findAll('[role="radio"]');
    expect(choices.map((choice) => choice.text())).toEqual(['2025', '2026', 'Les deux']);
    expect(page.find('[role="radiogroup"]').attributes('aria-label')).toBe('Année');
  });

  it('marks the choice on screen, which is both years until a reader picks one', () => {
    const page = mount(YearFilter, { props });
    expect(page.findAll('[role="radio"]')[2]?.attributes('aria-checked')).toBe('true');

    const one = mount(YearFilter, { props: { ...props, only: 2026 } });
    expect(one.findAll('[role="radio"]')[1]?.attributes('aria-checked')).toBe('true');
  });

  it('says which year was chosen, and says nothing for both', async () => {
    const page = mount(YearFilter, { props });
    await page.findAll('[role="radio"]')[0]?.trigger('click');
    await page.findAll('[role="radio"]')[2]?.trigger('click');
    expect(page.emitted('choose')).toEqual([[2025], [undefined]]);
  });

  it('offers to lay one year on top of the other, and to stop', async () => {
    const page = mount(YearFilter, { props });
    expect(page.find('[data-test="play"]').text()).toBe('Cumuler les années');
    await page.find('[data-test="play"]').trigger('click');
    expect(page.emitted('play')).toHaveLength(1);

    const running = mount(YearFilter, { props: { ...props, playing: true } });
    expect(running.find('[data-test="play"]').text()).toBe('Arrêter le cumul');
  });
});
