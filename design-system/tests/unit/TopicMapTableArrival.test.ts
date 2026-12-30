// @vitest-environment happy-dom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { mount } from '@vue/test-utils';
import TopicMapTable from '../../src/components/TopicMapTable.vue';

const row = (id: number, label: string) => ({
  id,
  label,
  entities: [label],
  articles: 7,
  direction: 'flat',
  years: [
    { year: 2025, articles: 2 },
    { year: 2026, articles: 5 },
  ],
  outlets: [{ handle: 'arretsurimages.net', articles: 7 }],
  othersArticles: 0,
});

const arriveAt = (id: number): void => {
  window.location.hash = `#sujet-${id}`;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};

// Every row answers that it is on screen, so nothing scrolls for being
// scrolled to already; the question here is only whether it is asked.
const watchScrolling = (): Map<string, number> => {
  const asked = new Map<string, number>();
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (this: Element) {
    asked.set(this.id, (asked.get(this.id) ?? 0) + 1);
  });
  return asked;
};

const table = (ids: number[]) =>
  mount(TopicMapTable, {
    props: {
      figureId: 'carte',
      caption: 'Les mots-clefs',
      years: [2025, 2026],
      rows: ids.map((id) => row(id, `mot-${id}`)),
      locale: 'fr-FR' as const,
    },
    attachTo: document.body,
  });

describe('arriving at a keyword from the map', () => {
  beforeEach(() => {
    window.location.hash = '';
    vi.restoreAllMocks();
  });

  it('brings a keyword into view when the address names it after the table is up', async () => {
    const asked = watchScrolling();
    const page = table([1, 2, 3]);
    await page.vm.$nextTick();

    // The tabs are all rendered at once, so this component does not mount
    // again when the reader is sent to another keyword: the second arrival
    // is the one that was never acted on.
    arriveAt(2);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(asked.get('sujet-2') ?? 0).toBeGreaterThan(0);
  });

  it('marks the keyword it arrived at, whichever arrival it is', async () => {
    watchScrolling();
    const page = table([1, 2, 3]);
    await page.vm.$nextTick();

    arriveAt(3);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(page.find('[data-arrived="true"]').exists()).toBe(true);
  });
});

// The address names a keyword by its word, in a query the shell reads: it
// resolves the word to a row, asks for that row's publications and hands
// them back here. No hash is ever written, so a scroll that waits for one
// waits for ever — which is what reaching a keyword by its address did.
describe('arriving at a keyword the address opened', () => {
  beforeEach(() => {
    window.location.hash = '';
    vi.restoreAllMocks();
  });

  it('brings into view the keyword whose publications arrive, with no hash set', async () => {
    const asked = watchScrolling();
    const page = table([1, 2, 3]);
    await page.vm.$nextTick();

    await page.setProps({ publications: { key: 'sujet-3', posts: [] } });
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(window.location.hash).toBe('');
    expect(asked.get('sujet-3') ?? 0).toBeGreaterThan(0);
  });

  it('follows the reader to the next keyword they open', async () => {
    const asked = watchScrolling();
    const page = table([1, 2, 3]);
    await page.vm.$nextTick();

    await page.setProps({ publications: { key: 'sujet-1', posts: [] } });
    await new Promise((resolve) => setTimeout(resolve, 20));
    await page.setProps({ publications: { key: 'sujet-3', posts: [] } });
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(asked.get('sujet-3') ?? 0).toBeGreaterThan(0);
  });

  it('asks for nothing when what opened is not a keyword of this table', async () => {
    const asked = watchScrolling();
    const page = table([1, 2, 3]);
    await page.vm.$nextTick();

    await page.setProps({ publications: { key: 'presse-lemonde.fr', posts: [] } });
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect([...asked.keys()]).toEqual([]);
  });
});
