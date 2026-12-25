// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

const panelFor = (week: number, withBoth = true) => ({
  week,
  label: `Semaine ${week}`,
  columns: [
    {
      year: 2025,
      heading: '2025',
      subheading: 'semaine du 16 juin, 7 journées collectées',
      rows: withBoth
        ? [
            {
              handle: 'a',
              rank: '1',
              value: '7 présences',
              held: false,
              days: [{ day: '2025-06-16', label: 'lundi', href: '/2025-06-16/actualites-du-x' }],
            },
            {
              handle: 'b',
              rank: '2',
              value: '6 présences',
              held: true,
              days: [{ day: '2025-06-17', label: 'mardi', href: '/2025-06-17/actualites-du-y' }],
            },
          ]
        : [],
      topics: withBoth
        ? [
            {
              label: 'Conflit Gaza',
              count: '11',
              width: 100,
              handles: ['a'],
              held: false,
              otherCount: '0',
              comparison: 'absent en 2026',
            },
            {
              label: 'Justice',
              count: '6',
              width: 55,
              handles: ['a', 'b'],
              held: true,
              otherCount: '6',
              comparison: 'autant en 2026',
            },
          ]
        : [],
      days: withBoth
        ? [{ day: '2025-06-16', label: 'lundi', href: '/2025-06-16/actualites-du-x' }]
        : [],
      ...(withBoth ? {} : { absent: 'Rien de collecté pour cette semaine en 2025.' }),
    },
    {
      year: 2026,
      heading: '2026',
      subheading: 'semaine du 15 juin, 7 journées collectées',
      rows: [
        {
          handle: 'b',
          rank: '1',
          value: '7 présences',
          held: true,
          days: [{ day: '2026-06-15', label: 'lundi', href: '/2026-06-15/actualites-du-z' }],
        },
        {
          handle: 'c',
          rank: '2',
          value: '5 présences',
          held: false,
          days: [],
        },
      ],
      topics: [
        {
          label: 'Justice',
          count: '6',
          width: 55,
          handles: ['b'],
          held: true,
          otherCount: '6',
          comparison: 'autant en 2025',
        },
      ],
      days: [{ day: '2026-06-15', label: 'lundi', href: '/2026-06-15/actualites-du-z' }],
    },
  ],
  summary: '1 média commun aux deux années, 1 sorti, 1 entré.',
  rowHeading: 'Média',
  valueHeading: 'Présences',
});

const props = {
  figureId: 'week-review-fr',
  heading: 'Semaine par semaine, 2025 contre 2026',
  note: 'Chaque semaine porte son propre classement.',
  years: ['2025', '2026'],
  scrubberLabel: 'Semaine',
  selected: 25,
  weeks: [
    { week: 1, label: 'S1', state: 'none', title: 'Semaine 1 : non collectée' },
    { week: 2, label: 'S2', state: 'one', title: 'Semaine 2 : une seule année' },
    { week: 25, label: 'S25', state: 'both', title: 'Semaine 25 : 2025 et 2026' },
  ],
  panels: [panelFor(1, false), panelFor(2, false), panelFor(25)],
};

const componentPath = join(root, 'src/components/WeekReviewPage.vue');

async function render(overrides: Record<string, unknown> = {}): Promise<string> {
  const { createSSRApp, h } = await import('vue');
  const { renderToString } = await import('vue/server-renderer');
  const component = (await import(/* @vite-ignore */ componentPath)).default;
  return renderToString(createSSRApp({ render: () => h(component, { ...props, ...overrides }) }));
}

describe('WeekReviewPage', () => {
  it('renders a tick per week as a radio, so arrows move between them', async () => {
    const html = await render();
    expect((html.match(/type="radio"/g) ?? []).length).toBe(props.weeks.length);
    expect(html).toContain('<fieldset');
  });

  it('marks each tick with whether its week can be compared', async () => {
    const html = await render();
    expect(html).toContain('data-state="both"');
    expect(html).toContain('data-state="one"');
    expect(html).toContain('data-state="none"');
  });

  it('checks the week the view model selected', async () => {
    const html = await render();
    expect(html).toMatch(/value="25"[^>]*checked|checked[^>]*value="25"/);
  });

  it('shows both years of the selected week side by side', async () => {
    const html = await render();
    expect(html).toContain('2025');
    expect(html).toContain('2026');
    expect((html.match(/rdp-week-review__column/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('marks a medium that held its place across both years', async () => {
    const html = await render();
    expect(html).toContain('data-held="true"');
  });

  it('states in words what changed in the week', async () => {
    expect(await render()).toContain('1 média commun aux deux années');
  });

  it('says when a year has nothing for the week instead of showing an empty column', async () => {
    const html = await render({ selected: 1 });
    expect(html).toContain('Rien de collecté');
  });

  it('carries no app chrome: no calendar, no sidebar, no site navigation', async () => {
    const html = await render();
    expect(html).not.toContain('rdp-sidebar');
    expect(html).not.toContain('rdp-date-grid');
    expect(html).not.toContain('<aside');
  });

  it('puts no NaN or undefined in the markup', async () => {
    const html = await render();
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('undefined');
  });
});

describe('WeekReviewPage — moving along the scrubber', () => {
  async function mount() {
    const { mount } = await import('@vue/test-utils');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return mount(component, { props });
  }

  it('swaps the panel when another week is picked, without a fetch', async () => {
    const wrapper = await mount();
    expect(wrapper.find('.rdp-week-review__panel').text()).toContain('Semaine 25');
    const radios = wrapper.findAll('.rdp-week-review__tick-input');
    await radios[1]?.setValue(true);
    expect(wrapper.find('.rdp-week-review__panel').text()).toContain('Semaine 2');
  });

  it('keeps every week available at once, so no week needs loading', async () => {
    const wrapper = await mount();
    expect(wrapper.findAll('.rdp-week-review__tick-input')).toHaveLength(props.weeks.length);
  });
});

describe('WeekReviewPage — fitting a narrow screen', () => {
  it('lets the scrubber scroll instead of the page', async () => {
    // Measured at 320px: without min-inline-size the fieldset grew to 1052px
    // and the whole document scrolled sideways.
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(join(root, 'src/styles/components.css'), 'utf-8');
    const block = css.slice(css.indexOf('.rdp-week-review__scrubber {'));
    expect(block).toContain('min-inline-size: 0');
    expect(block.slice(block.indexOf('.rdp-week-review__ticks'))).toContain('overflow-x: auto');
  });
});

describe('WeekReviewPage — the topical view', () => {
  it('shows what the week was about, as a bar per topic', async () => {
    const html = await render();
    expect(html).toContain('Conflit Gaza');
    expect(html).toContain('rdp-week-review__topic');
  });

  it('states the size of the difference, not merely that both years had it', async () => {
    const html = await render();
    expect(html).toContain('autant en 2026');
    expect(html).toContain('absent en 2026');
  });

  it('gives each bar its width, so the two years compare by eye', async () => {
    expect(await render()).toMatch(/--topic-width:\s*100/);
  });

  it('links the week to the day pages behind it', async () => {
    const html = await render();
    expect(html).toContain('/2025-06-16/actualites-du-x');
    expect(html).toContain('lundi');
  });
});

describe('WeekReviewPage — diving in', () => {
  async function mount() {
    const { mount } = await import('@vue/test-utils');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return mount(component, { props });
  }

  it('picking a topic marks the media that covered it', async () => {
    const wrapper = await mount();
    expect(wrapper.find('[data-covered="true"]').exists()).toBe(false);
    await wrapper.findAll('.rdp-week-review__topic')[0]?.trigger('click');
    const covered = wrapper.findAll('[data-covered="true"]');
    expect(covered.length).toBeGreaterThan(0);
    expect(covered[0]?.text()).toContain('a');
  });

  it('picking the same topic again clears it', async () => {
    const wrapper = await mount();
    const topic = wrapper.findAll('.rdp-week-review__topic')[0];
    await topic?.trigger('click');
    await topic?.trigger('click');
    expect(wrapper.find('[data-covered="true"]').exists()).toBe(false);
  });

  it('says which topic is picked, in a region that was there on load', async () => {
    const wrapper = await mount();
    const live = wrapper.find('[role="status"]');
    expect(live.exists()).toBe(true);
    await wrapper.findAll('.rdp-week-review__topic')[0]?.trigger('click');
    expect(wrapper.find('[role="status"]').text()).toContain('Conflit Gaza');
  });

  it('reports the topic as pressed, not by colour alone', async () => {
    const wrapper = await mount();
    const topic = wrapper.findAll('.rdp-week-review__topic')[0];
    expect(topic?.attributes('aria-pressed')).toBe('false');
    await topic?.trigger('click');
    expect(wrapper.findAll('.rdp-week-review__topic')[0]?.attributes('aria-pressed')).toBe('true');
  });

  it('forgets the picked topic when the week changes', async () => {
    const wrapper = await mount();
    await wrapper.findAll('.rdp-week-review__topic')[0]?.trigger('click');
    await wrapper.findAll('.rdp-week-review__tick-input')[1]?.setValue(true);
    expect(wrapper.find('[data-covered="true"]').exists()).toBe(false);
  });
});
