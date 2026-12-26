// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import YearFilter from '../../src/components/YearFilter.vue';

const props = { years: [2025, 2026] as [number, number], legend: 'Année' };

describe('YearFilter — one year, the other, or both', () => {
  it('offers both years and the pair of them, as one choice', () => {
    const page = mount(YearFilter, { props });
    const choices = page.findAll('.rdp-choice-bar__choice');
    expect(choices.map((choice) => choice.text())).toEqual(['2025', '2026', 'Les deux']);
    expect(page.find('legend').text()).toBe('Année');
  });

  it('marks the choice on screen, which is both years until a reader picks one', () => {
    const page = mount(YearFilter, { props });
    const checked = (view: ReturnType<typeof mount>): boolean[] =>
      view
        .findAll('input[type="radio"]')
        .map((radio) => (radio.element as HTMLInputElement).checked);
    expect(checked(mount(YearFilter, { props }))).toEqual([false, false, true]);
    expect(checked(mount(YearFilter, { props: { ...props, only: 2026 } }))).toEqual([
      false,
      true,
      false,
    ]);
  });

  it('says which year was chosen, and says nothing for both', async () => {
    const page = mount(YearFilter, { props });
    await page.findAll('input[type="radio"]')[0]?.setValue(true);
    await page.findAll('input[type="radio"]')[2]?.setValue(true);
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
