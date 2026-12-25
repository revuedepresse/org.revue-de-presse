// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

const panelFor = (week: number, withBoth = true) => ({
  week,
  label: `Semaine ${week}`,
  anchor: `semaine-${week}`,
  columns: [
    {
      year: 2025,
      heading: `Semaine 2025-S${String(week).padStart(2, '0')}`,
      tally: '70 articles analysés — Engagement total : 18 718',
      headline: {
        quote: '« Le fait marquant de la semaine. »',
        source: '— a',
        href: '/2025-06-16/actualites-du-x',
      },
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
      heading: `Semaine 2026-S${String(week).padStart(2, '0')}`,
      tally: '68 articles analysés — Engagement total : 12 004',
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
  butterfly: {
    leftYear: '2025',
    rightYear: '2026',
    caption: 'Engagement par thème sur l’année.',
    rows: [
      {
        label: 'Conflit Gaza',
        left: { count: '4 000', width: 100 },
        right: { count: '2 000', width: 50 },
        total: 6000,
        lean: '2× plus en 2025',
      },
      {
        label: 'Justice',
        left: { count: '0', width: 0 },
        right: { count: '900', width: 23 },
        total: 900,
        lean: 'absent en 2025',
      },
    ],
  },
  seasons: [
    {
      label: '❄️',
      weeks: [{ week: 1, label: 'S1', state: 'none', title: 'Semaine 1 : non collectée' }],
    },
    {
      label: '🌸',
      weeks: [{ week: 2, label: 'S2', state: 'one', title: 'Semaine 2 : une seule année' }],
    },
    {
      label: '☀️',
      weeks: [{ week: 25, label: 'S25', state: 'both', title: 'Semaine 25 : 2025 et 2026' }],
    },
    { label: '🍂', weeks: [] },
  ],
  weeks: [
    { week: 1, label: 'S1', state: 'none', title: 'Semaine 1 : non collectée' },
    { week: 2, label: 'S2', state: 'one', title: 'Semaine 2 : une seule année' },
    { week: 25, label: 'S25', state: 'both', title: 'Semaine 25 : 2025 et 2026' },
  ],
  panels: [panelFor(1, false), panelFor(2, false), panelFor(25)],
  sections: [panelFor(1, false), panelFor(2, false), panelFor(25)],
};

const componentPath = join(root, 'src/components/WeekReviewPage.vue');

async function render(overrides: Record<string, unknown> = {}): Promise<string> {
  const { createSSRApp, h } = await import('vue');
  const { renderToString } = await import('vue/server-renderer');
  const component = (await import(/* @vite-ignore */ componentPath)).default;
  return renderToString(createSSRApp({ render: () => h(component, { ...props, ...overrides }) }));
}

describe('WeekReviewPage', () => {
  it('navigates by week anchors grouped into seasons, as the 2025 review did', async () => {
    const html = await render();
    expect(html).toContain('<nav');
    expect(html).toContain('href="#semaine-25"');
    expect(html).toContain('Printemps');
    expect(html).toContain('Automne');
  });

  it('marks each tick with whether its week can be compared', async () => {
    const html = await render();
    expect(html).toContain('data-state="both"');
    expect(html).toContain('data-state="one"');
    expect(html).toContain('data-state="none"');
  });

  it('puts every week on the page, each at its own anchor', async () => {
    const html = await render();
    expect(html).toContain('id="semaine-1"');
    expect(html).toContain('id="semaine-25"');
    expect((html.match(/rdp-week-review__panel"/g) ?? []).length).toBe(props.sections.length);
  });

  it('heads each year of a week the way the 2025 review headed it', async () => {
    const html = await render();
    expect(html).toContain('Semaine 2025-S25');
    expect(html).toContain('Semaine 2026-S25');
  });

  it('states the articles read and the engagement they drew', async () => {
    expect(await render()).toContain('Engagement total : 18 718');
  });

  it('quotes the week’s most relayed article under its themes', async () => {
    const html = await render();
    expect(html).toContain('Le fait marquant de la semaine');
    expect(html).toContain('<blockquote');
  });

  it('calls the theme table what the 2025 review called it', async () => {
    expect(await render()).toContain('Thèmes dominants');
  });

  it('shows both years of a week side by side', async () => {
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
    expect(await render()).toContain('Rien de collecté');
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

describe('WeekReviewPage — navigating the year', () => {
  async function mount() {
    const { mount } = await import('@vue/test-utils');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    return mount(component, { props });
  }

  it('offers a link per week, each to a section that exists on the page', async () => {
    const wrapper = await mount();
    const links = wrapper.findAll('.rdp-week-review__nav-week');
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      const href = link.attributes('href') ?? '';
      expect(wrapper.find(href).exists()).toBe(true);
    }
  });

  it('marks in the nav which weeks can be compared at all', async () => {
    const wrapper = await mount();
    const states = wrapper
      .findAll('.rdp-week-review__nav-week')
      .map((link) => link.attributes('data-state'));
    expect(states).toContain('both');
    expect(states).toContain('none');
  });
});

describe('WeekReviewPage — fitting a narrow screen', () => {
  it('wraps the week nav rather than letting the page scroll sideways', async () => {
    const { readFileSync } = await import('node:fs');
    const css = readFileSync(join(root, 'src/styles/components.css'), 'utf-8');
    const nav = css.slice(
      css.indexOf('.rdp-week-review__nav {'),
      css.indexOf('.rdp-week-review__panel {'),
    );
    expect(nav).toContain('flex-wrap: wrap');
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
    const topic = wrapper.findAll('.rdp-week-review__topic')[0];
    const name = topic?.find('.rdp-week-review__topic-name').text() ?? '';
    expect(name).not.toBe('');
    await topic?.trigger('click');
    expect(wrapper.find('[role="status"]').text()).toContain(name);
  });

  it('reports the topic as pressed, not by colour alone', async () => {
    const wrapper = await mount();
    const topic = wrapper.findAll('.rdp-week-review__topic')[0];
    expect(topic?.attributes('aria-pressed')).toBe('false');
    await topic?.trigger('click');
    expect(wrapper.findAll('.rdp-week-review__topic')[0]?.attributes('aria-pressed')).toBe('true');
  });

  it('marks only the week the theme was picked in, not every week on the page', async () => {
    const wrapper = await mount();
    await wrapper.findAll('.rdp-week-review__topic')[0]?.trigger('click');
    const sections = wrapper.findAll('.rdp-week-review__panel');
    const marked = sections.filter((s) => s.find('[data-covered="true"]').exists());
    expect(marked).toHaveLength(1);
  });
});

describe('WeekReviewPage — the year’s themes face to face', () => {
  it('gives each theme one row with both years reaching out from the label', async () => {
    const html = await render();
    expect(html).toContain('rdp-butterfly');
    expect((html.match(/rdp-butterfly__label/g) ?? []).length).toBe(props.butterfly.rows.length);
  });

  it('names which side is which year', async () => {
    const html = await render();
    expect(html).toMatch(/rdp-butterfly__head--left">\s*2025\s*</);
    expect(html).toMatch(/rdp-butterfly__head--right">\s*2026\s*</);
  });

  it('puts each bar’s own number beside it, so the length is never the only telling', async () => {
    const html = await render();
    expect(html).toContain('4 000');
    expect(html).toContain('2 000');
  });

  it('writes out which way the theme leaned', async () => {
    const html = await render();
    expect(html).toContain('2× plus en 2025');
    expect(html).toContain('absent en 2025');
  });

  it('scales the two sides against one maximum', async () => {
    const html = await render();
    expect(html).toMatch(/--bar:\s*100/);
    expect(html).toMatch(/--bar:\s*50/);
  });

  it('is a table, so it reads without the bars at all', async () => {
    const html = await render();
    const figure = html.slice(html.indexOf('rdp-butterfly'), html.indexOf('rdp-week-review__nav'));
    expect(figure).toContain('<th scope="row"');
    expect(figure).toContain('<figcaption');
    // Every bar is decoration; the numbers carry the figure.
    expect((figure.match(/rdp-butterfly__bar/g) ?? []).length).toBeGreaterThan(0);
    expect(figure).toContain('aria-hidden="true"');
  });
});

describe('WeekReviewPage — a year that collected nothing for a week', () => {
  it('says so and nothing else: no tally, no quote', async () => {
    const html = await render();
    const week = html.slice(html.indexOf('id="semaine-1"'), html.indexOf('id="semaine-2"'));
    // The first of the week's two year columns is the one with nothing.
    const columns = week.split('<section class="rdp-week-review__column">');
    const absent = columns[1] ?? '';
    expect(absent).toContain('Rien de collecté');
    // Claiming 70 articles and quoting one of them under "nothing collected"
    // is the figure contradicting itself.
    expect(absent).not.toContain('articles analysés');
    expect(absent).not.toContain('<blockquote');
  });
});
