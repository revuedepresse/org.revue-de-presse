// @vitest-environment happy-dom
import { nextTick } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import ChoiceBar from '../../src/components/ChoiceBar.vue';

const choices = [
  { key: 'presse-francaise', label: 'Presse établie', hint: 'Les titres de la presse française.' },
  { key: 'coop', label: 'Sociétaires de Coop-médias', hint: 'Les médias membres de la coopérative.' },
];

describe('a choice says what it does, not only what it is called', () => {
  it('carries its explanation where a reader and a screen reader both reach it', async () => {
    const page = mount(ChoiceBar, { props: { legend: 'Liste lue', chosen: 'presse-francaise', choices } });

    const hints = page.findAll('[data-test="choice-hint"]');
    expect(hints.length, 'one hint per choice').toBe(2);
    expect(hints[0]!.text()).toContain('presse française');

    const inputs = page.findAll('.rdp-choice-bar__input');
    expect(inputs[0]!.attributes('aria-describedby')).toBe(hints[0]!.attributes('id'));
  });

  it('shows the explanation while a choice is pointed at or focused', async () => {
    const page = mount(ChoiceBar, { props: { legend: 'Liste lue', chosen: 'presse-francaise', choices } });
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
        chosen: 'presse-francaise',
        choices: [{ key: 'presse-francaise', label: 'Presse établie', short: 'Presse' }],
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

describe('a note never leaves the window', () => {
  it('slides back by what it overruns, and no further', async () => {
    const page = mount(ChoiceBar, {
      props: { legend: 'Liste lue', chosen: 'presse-francaise', choices },
      attachTo: document.body,
    });
    const note = page.findAll('[data-test="choice-hint"]')[1]!.element as HTMLElement;
    // A note running 40 points past the right-hand edge of a 400-point window.
    Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true });
    note.getBoundingClientRect = () => ({ left: 180, right: 428, width: 248 }) as DOMRect;

    await page.findAll('.rdp-choice-bar__choice')[1]!.trigger('pointerenter');
    await page.vm.$nextTick();
    expect(note.style.getPropertyValue('--rdp-choice-hint-shift')).toBe('-40px');

    await page.findAll('.rdp-choice-bar__choice')[1]!.trigger('pointerleave');
    expect(note.style.getPropertyValue('--rdp-choice-hint-shift')).toBe('');
  });

  it('slides forward when it would start before the edge', async () => {
    const page = mount(ChoiceBar, {
      props: { legend: 'Liste lue', chosen: 'presse-francaise', choices },
      attachTo: document.body,
    });
    const note = page.findAll('[data-test="choice-hint"]')[0]!.element as HTMLElement;
    Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true });
    note.getBoundingClientRect = () => ({ left: -30, right: 218, width: 248 }) as DOMRect;

    await page.findAll('.rdp-choice-bar__choice')[0]!.trigger('pointerenter');
    await page.vm.$nextTick();
    expect(note.style.getPropertyValue('--rdp-choice-hint-shift')).toBe('42px');
  });
});

describe('a press always says what was pressed', () => {
  it('speaks up even when the browser already marked that radio', async () => {
    const page = mount(ChoiceBar, { props: { legend: 'Liste lue', chosen: 'presse-francaise', choices } });
    const second = page.findAll('.rdp-choice-bar__input')[1]!;

    // The browser marks the radio itself; a second press on it fires no
    // `change`, so a bar that listened only for `change` went quiet and the
    // reader's press did nothing.
    (second.element as HTMLInputElement).checked = true;
    await second.trigger('click');
    await second.trigger('click');

    expect(page.emitted('choose')).toEqual([['coop'], ['coop']]);
  });
});

describe('the bar telling a reader something rises above the others', () => {
  it('says so while a note is open, and stops saying so when it closes', async () => {
    const page = mount(ChoiceBar, { props: { legend: 'Liste lue', chosen: 'presse-francaise', choices } });
    expect(page.find('fieldset').attributes('data-telling')).toBe('false');

    await page.findAll('.rdp-choice-bar__choice')[0]!.trigger('pointerenter');
    expect(page.find('fieldset').attributes('data-telling')).toBe('true');

    await page.findAll('.rdp-choice-bar__choice')[0]!.trigger('pointerleave');
    expect(page.find('fieldset').attributes('data-telling')).toBe('false');
  });
});

describe('a reader with no pointer still gets the note', () => {
  it('shows the pressed choice’s note for a while, then lets it go', async () => {
    vi.useFakeTimers();
    const page = mount(ChoiceBar, { props: { legend: 'Liste lue', chosen: 'presse-francaise', choices } });
    const second = page.findAll('.rdp-choice-bar__input')[1]!;

    await second.trigger('click');
    const notes = () => page.findAll('[data-test="choice-hint"]').map((n) => n.attributes('data-open'));
    expect(notes()[1]).toBe('true');

    vi.advanceTimersByTime(4000);
    await nextTick();
    expect(notes()[1]).toBe('false');
    vi.useRealTimers();
  });
});
