// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import ChoiceBar from '../../src/components/ChoiceBar.vue';

const choices = [
  { key: 'fr', label: 'Presse établie', hint: 'Les titres de la presse française.' },
  { key: 'coop', label: 'Sociétaires de Coop-médias', hint: 'Les médias membres de la coopérative.' },
];

describe('a choice says what it does, not only what it is called', () => {
  it('carries its explanation where a reader and a screen reader both reach it', async () => {
    const page = mount(ChoiceBar, { props: { legend: 'Liste lue', chosen: 'fr', choices } });

    const hints = page.findAll('[data-test="choice-hint"]');
    expect(hints.length, 'one hint per choice').toBe(2);
    expect(hints[0]!.text()).toContain('presse française');

    const inputs = page.findAll('.rdp-choice-bar__input');
    expect(inputs[0]!.attributes('aria-describedby')).toBe(hints[0]!.attributes('id'));
  });

  it('shows the explanation while a choice is pointed at or focused', async () => {
    const page = mount(ChoiceBar, { props: { legend: 'Liste lue', chosen: 'fr', choices } });
    const labels = page.findAll('.rdp-choice-bar__choice');

    expect(page.find('[data-test="choice-hint"]').attributes('data-open')).toBe('false');
    await labels[1]!.trigger('pointerenter');
    expect(page.findAll('[data-test="choice-hint"]')[1]!.attributes('data-open')).toBe('true');
    await labels[1]!.trigger('pointerleave');
    expect(page.findAll('[data-test="choice-hint"]')[1]!.attributes('data-open')).toBe('false');

    await page.findAll('.rdp-choice-bar__input')[1]!.trigger('focus');
    expect(page.findAll('[data-test="choice-hint"]')[1]!.attributes('data-open')).toBe('true');
  });

  it('says nothing where a choice explains itself', () => {
    const page = mount(ChoiceBar, {
      props: { legend: 'Année', chosen: '2025', choices: [{ key: '2025', label: '2025' }] },
    });
    expect(page.find('[data-test="choice-hint"]').exists()).toBe(false);
  });
});

describe('a narrow screen gets the short name', () => {
  it('carries both names, and shows one at a time', () => {
    const page = mount(ChoiceBar, {
      props: {
        legend: 'Liste lue',
        chosen: 'fr',
        choices: [{ key: 'fr', label: 'Presse établie', short: 'Presse' }],
      },
    });
    expect(page.find('.rdp-choice-bar__long').text()).toBe('Presse établie');
    expect(page.find('.rdp-choice-bar__short').text()).toBe('Presse');
  });

  it('shows the full name where there is no short one', () => {
    const page = mount(ChoiceBar, {
      props: { legend: 'Année', chosen: '2025', choices: [{ key: '2025', label: '2025' }] },
    });
    expect(page.find('.rdp-choice-bar__short').exists()).toBe(false);
    expect(page.find('.rdp-choice-bar__long').text()).toBe('2025');
  });
});
