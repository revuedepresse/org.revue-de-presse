// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import TopicMapTable from '../../src/components/TopicMapTable.vue';

enableAutoUnmount(afterEach);

const row = (id: number, label: string, articles = 5) => ({
  id,
  label,
  articles,
  direction: 'up' as const,
  delta: 2,
  share: 0.5,
  years: [{ year: 2026, articles }],
  outlets: [],
  othersArticles: 0,
});

const table = () =>
  mount(TopicMapTable, {
    attachTo: document.body,
    props: {
      figureId: 'mots',
      caption: 'Les mots-clefs',
      years: [2025, 2026],
      only: 2026,
      rows: [row(1, 'justice'), row(2, 'santé', 0), row(3, 'école')],
      locale: 'fr-FR' as const,
    },
  });

const press = (key: string, more: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more });
  (document.activeElement ?? document.body).dispatchEvent(event);
  return event;
};

const at = (): string | undefined => document.activeElement?.textContent?.trim();

describe('the keywords walked from the keyboard', () => {
  it.each([
    ['j', 'k'],
    ['ArrowDown', 'ArrowUp'],
  ])('goes down on %s and up on %s, through a keyword with nothing to open', (down, up) => {
    table();
    press(down);
    expect(at()).toBe('justice');
    press(down);
    expect(at()).toBe('santé');
    press(down);
    expect(at()).toBe('école');
    press(up);
    expect(at()).toBe('santé');
  });

  it('gives the arrows back to the page past either end', () => {
    table();
    press('ArrowDown');
    expect(press('ArrowUp').defaultPrevented).toBe(false);
    press('G', { shiftKey: true });
    expect(press('ArrowDown').defaultPrevented).toBe(false);
    expect(at()).toBe('école');
  });

  it('goes to the last on G and the first on g twice, not once', () => {
    table();
    press('G', { shiftKey: true });
    expect(at()).toBe('école');
    press('g');
    expect(at()).toBe('école');
    press('g');
    expect(at()).toBe('justice');
  });

  it('types letters in the search, and leaves it downwards for the first match', async () => {
    const page = table();
    const field = page.get<HTMLInputElement>('[data-test="subject-search"]');
    await field.setValue('eco');
    field.element.focus();

    expect(press('j').defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(field.element);
    press('ArrowDown');
    expect(at()).toBe('école');
  });

  it('stays still in a tab that is not open, under a dialog, and with a modifier', () => {
    const page = table();
    expect(press('j', { ctrlKey: true }).defaultPrevented).toBe(false);

    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.setAttribute('open', '');
    expect(press('j').defaultPrevented).toBe(false);
    dialog.remove();

    page.element.parentElement!.setAttribute('hidden', 'until-found');
    expect(press('j').defaultPrevented).toBe(false);
  });
});
