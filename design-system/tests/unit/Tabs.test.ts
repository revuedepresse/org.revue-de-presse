// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { h } from 'vue';
import Tabs from '../../src/components/Tabs.vue';
import { styleSheet } from './_styles';

const props = {
  label: 'Les trois lectures de l’année',
  tabs: [
    { id: 'chronologie', label: 'Chronologie' },
    { id: 'carte', label: 'Carte' },
    { id: 'sujets', label: 'Sujets' },
  ],
};

const slots = {
  chronologie: () => h('p', 'les semaines'),
  carte: () => h('p', 'la carte'),
  sujets: () => h('p', 'le tableau'),
};

const mountTabs = () => mount(Tabs, { props, slots });

describe('Tabs', () => {
  it('names the list of tabs, so it is not an unlabelled row of buttons', () => {
    const list = mountTabs().find('[role="tablist"]');
    expect(list.attributes('aria-label')).toBe('Les trois lectures de l’année');
  });

  it('offers one button per tab', () => {
    expect(mountTabs().findAll('[role="tab"]').map((tab) => tab.text())).toEqual([
      'Chronologie',
      'Carte',
      'Sujets',
    ]);
  });

  it('opens on the first tab', () => {
    const page = mountTabs();
    expect(page.findAll('[role="tab"]')[0]!.attributes('aria-selected')).toBe('true');
    expect(page.findAll('[role="tab"]')[1]!.attributes('aria-selected')).toBe('false');
  });

  it('renders every panel, so find-in-page reaches what is not on screen', () => {
    expect(mountTabs().findAll('[role="tabpanel"]')).toHaveLength(3);
  });

  it('hides the panels whose tab is not selected, and only those', () => {
    const panels = mountTabs().findAll('[role="tabpanel"]');
    expect(panels[0]!.attributes('hidden')).toBeUndefined();
    expect(panels[1]!.attributes('hidden')).toBe('until-found');
    expect(panels[2]!.attributes('hidden')).toBe('until-found');
  });

  it('names each panel by its tab', () => {
    const page = mountTabs();
    const tab = page.findAll('[role="tab"]')[1]!;
    const panel = page.findAll('[role="tabpanel"]')[1]!;
    expect(panel.attributes('aria-labelledby')).toBe(tab.attributes('id'));
  });

  it('shows the panel of the tab that was clicked', async () => {
    const page = mountTabs();
    await page.findAll('[role="tab"]')[1]!.trigger('click');
    const panels = page.findAll('[role="tabpanel"]');
    expect(panels[1]!.attributes('hidden')).toBeUndefined();
    expect(panels[0]!.attributes('hidden')).toBe('until-found');
    expect(page.findAll('[role="tab"]')[1]!.attributes('aria-selected')).toBe('true');
  });

  it('keeps one tab stop for the row, on the selected tab', async () => {
    const page = mountTabs();
    expect(page.findAll('[role="tab"]').map((tab) => tab.attributes('tabindex'))).toEqual([
      '0',
      '-1',
      '-1',
    ]);
    await page.findAll('[role="tab"]')[2]!.trigger('click');
    expect(page.findAll('[role="tab"]').map((tab) => tab.attributes('tabindex'))).toEqual([
      '-1',
      '-1',
      '0',
    ]);
  });

  it('moves along the row with the arrow keys, selection following focus', async () => {
    const page = mountTabs();
    await page.findAll('[role="tab"]')[0]!.trigger('keydown', { key: 'ArrowRight' });
    expect(page.findAll('[role="tab"]')[1]!.attributes('aria-selected')).toBe('true');
    await page.findAll('[role="tab"]')[1]!.trigger('keydown', { key: 'ArrowLeft' });
    expect(page.findAll('[role="tab"]')[0]!.attributes('aria-selected')).toBe('true');
  });

  it('wraps around the ends, as a row of tabs does', async () => {
    const page = mountTabs();
    await page.findAll('[role="tab"]')[0]!.trigger('keydown', { key: 'ArrowLeft' });
    expect(page.findAll('[role="tab"]')[2]!.attributes('aria-selected')).toBe('true');
    await page.findAll('[role="tab"]')[2]!.trigger('keydown', { key: 'ArrowRight' });
    expect(page.findAll('[role="tab"]')[0]!.attributes('aria-selected')).toBe('true');
  });

  it('jumps to either end with Home and End', async () => {
    const page = mountTabs();
    await page.findAll('[role="tab"]')[0]!.trigger('keydown', { key: 'End' });
    expect(page.findAll('[role="tab"]')[2]!.attributes('aria-selected')).toBe('true');
    await page.findAll('[role="tab"]')[2]!.trigger('keydown', { key: 'Home' });
    expect(page.findAll('[role="tab"]')[0]!.attributes('aria-selected')).toBe('true');
  });

  it('follows the tab a reader found with find-in-page', async () => {
    const page = mountTabs();
    await page.findAll('[role="tabpanel"]')[2]!.trigger('beforematch');
    expect(page.findAll('[role="tab"]')[2]!.attributes('aria-selected')).toBe('true');
  });

  it('gives the panel on show a tab stop, and only that one', async () => {
    const page = mountTabs();
    expect(page.findAll('[role="tabpanel"]').map((panel) => panel.attributes('tabindex'))).toEqual([
      '0',
      undefined,
      undefined,
    ]);
    await page.findAll('[role="tab"]')[1]!.trigger('click');
    expect(page.findAll('[role="tabpanel"]').map((panel) => panel.attributes('tabindex'))).toEqual([
      undefined,
      '0',
      undefined,
    ]);
  });
});

describe('Tabs — a tab that can be linked to', () => {
  const tabs = [
    { id: 'chronologie', label: 'Chronologie' },
    { id: 'carte', label: 'Carte' },
  ];

  it('shows the tab it is given rather than the first one', () => {
    const page = mount(Tabs, { props: { label: 'Lectures', tabs, chosen: 'carte' } });
    const buttons = page.findAll('[role="tab"]');
    expect(buttons[1]?.attributes('aria-selected')).toBe('true');
    expect(buttons[0]?.attributes('aria-selected')).toBe('false');
  });

  it('announces the reader’s choice, so the page can put it in the address', async () => {
    const page = mount(Tabs, { props: { label: 'Lectures', tabs, chosen: 'chronologie' } });
    await page.findAll('[role="tab"]')[1]?.trigger('click');
    expect(page.emitted('choose')?.[0]).toEqual(['carte']);
  });

  it('keeps choosing for itself when no tab is given', async () => {
    const page = mount(Tabs, { props: { label: 'Lectures', tabs } });
    await page.findAll('[role="tab"]')[1]?.trigger('click');
    expect(page.findAll('[role="tab"]')[1]?.attributes('aria-selected')).toBe('true');
  });
});

describe('Tabs — the tab and its panel name each other once', () => {
  it('leaves the naming to the panel, which is the end screen readers read', () => {
    const page = mountTabs();
    const tabs = page.findAll('[role="tab"]');
    const panels = page.findAll('[role="tabpanel"]');

    expect(tabs).toHaveLength(panels.length);
    for (const [index, tab] of tabs.entries()) {
      expect(tab.attributes('aria-controls'), `tab ${index} carries aria-controls`).toBeUndefined();
      expect(panels[index]!.attributes('aria-labelledby')).toBe(tab.attributes('id'));
    }
  });
});

describe('Tabs — a reading off the edge of the row', () => {
  it('brings the chosen tab into the row, without scrolling the page', async () => {
    const asked: { from: Element; how: unknown }[] = [];
    const was = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function into(this: Element, how?: unknown): void {
      asked.push({ from: this, how });
    };

    try {
      const page = mountTabs();
      await page.findAll('[role="tab"]')[2]!.trigger('click');
      await page.vm.$nextTick();

      const last = asked.at(-1);
      expect(last?.from).toBe(page.findAll('[role="tab"]')[2]!.element);
      expect(last?.how).toMatchObject({ inline: 'nearest', container: 'nearest' });
    } finally {
      Element.prototype.scrollIntoView = was;
    }
  });
});

describe('Tabs — three readings, one row, no space left over', () => {
  const styles = (): string => {
    const sheet = styleSheet();
    const at = sheet.indexOf('.rdp-tabs__list {');
    let depth = 0;
    for (let i = sheet.indexOf('{', at); i < sheet.length; i += 1) {
      if (sheet[i] === '{') depth += 1;
      if (sheet[i] === '}') {
        depth -= 1;
        if (depth === 0) return sheet.slice(at, i + 1);
      }
    }
    return '';
  };

  it('shares the row out equally between the tabs', () => {
    const rule = styles();

    expect(rule).toMatch(/display: grid/);
    expect(rule).toMatch(/grid-auto-flow: column/);
    // An equal share each, but never under the label it carries: a tab whose
    // name is cut is worse than a row that scrolls.
    expect(rule).toMatch(/grid-auto-columns: minmax\(max-content, 1fr\)/);
  });

  it('keeps the row one row, scrolled when the labels do not fit', () => {
    const rule = styles();

    expect(rule).toMatch(/overflow-x: auto/);
    expect(rule).not.toMatch(/flex-wrap/);
  });
});
