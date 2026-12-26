// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ChoiceBar from '../../src/components/ChoiceBar.vue';

const props = {
  legend: 'Liste lue',
  chosen: 'fr',
  choices: [
    { key: 'fr', label: 'Médias français' },
    { key: 'coop-medias', label: 'Coop-médias' },
    { key: 'both', label: 'Les deux' },
  ],
};

describe('ChoiceBar — one of a handful, chosen in place', () => {
  it('states the choices as one group, named', () => {
    const page = mount(ChoiceBar, { props });
    expect(page.find('[role="radiogroup"]').attributes('aria-label')).toBe('Liste lue');
    expect(page.findAll('[role="radio"]').map((choice) => choice.text())).toEqual([
      'Médias français',
      'Coop-médias',
      'Les deux',
    ]);
  });

  it('marks the one on screen, and only that one', () => {
    const page = mount(ChoiceBar, { props: { ...props, chosen: 'coop-medias' } });
    expect(
      page.findAll('[role="radio"]').map((choice) => choice.attributes('aria-checked')),
    ).toEqual(['false', 'true', 'false']);
  });

  it('says which one a reader pressed', async () => {
    const page = mount(ChoiceBar, { props });
    await page.findAll('[role="radio"]')[1]?.trigger('click');
    expect(page.emitted('choose')).toEqual([['coop-medias']]);
  });
});
