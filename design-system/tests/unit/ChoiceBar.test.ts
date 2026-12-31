// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ChoiceBar from '../../src/components/ChoiceBar.vue';

const props = {
  legend: 'Liste lue',
  chosen: 'presse-francaise',
  choices: [
    { key: 'presse-francaise', label: 'Médias français' },
    { key: 'medias-societaires-coop-medias', label: 'Coop-médias' },
    { key: 'both', label: 'Les deux' },
  ],
};

describe('ChoiceBar — one of a handful, chosen in place', () => {
  it('states the choices as one named group of radios the browser itself drives', () => {
    const page = mount(ChoiceBar, { props });
    expect(page.find('fieldset').exists()).toBe(true);
    expect(page.find('legend').text()).toBe('Liste lue');
    const radios = page.findAll('input[type="radio"]');
    expect(radios).toHaveLength(3);
    // One name binds them, so the arrow keys move between them and only one
    // can be chosen — behaviour no script of ours has to provide.
    const names = new Set(radios.map((radio) => radio.attributes('name')));
    expect(names.size).toBe(1);
    expect(page.findAll('label').map((label) => label.text())).toEqual([
      'Médias français',
      'Coop-médias',
      'Les deux',
    ]);
  });

  it('gives every group on a page its own name, so two never fight', () => {
    const page = mount(
      {
        components: { ChoiceBar },
        template: '<div><ChoiceBar v-bind="one" /><ChoiceBar v-bind="two" /></div>',
        data: () => ({ one: props, two: { ...props, legend: 'Année lue' } }),
      },
      {},
    );
    const names = page.findAll('input[type="radio"]').map((radio) => radio.attributes('name'));
    expect(new Set(names).size).toBe(2);
  });

  it('marks the one on screen, and only that one', () => {
    const page = mount(ChoiceBar, { props: { ...props, chosen: 'medias-societaires-coop-medias' } });
    expect(
      page.findAll('input[type="radio"]').map((radio) => (radio.element as HTMLInputElement).checked),
    ).toEqual([false, true, false]);
  });

  it('says which one a reader chose', async () => {
    const page = mount(ChoiceBar, { props });
    await page.findAll('input[type="radio"]')[1]?.setValue(true);
    expect(page.emitted('choose')).toEqual([['medias-societaires-coop-medias']]);
  });
});
