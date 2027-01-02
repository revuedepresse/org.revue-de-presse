// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import TwoPresses from '../../src/components/TwoPresses.vue';
import { styleSheet } from './_styles';

const side = (label: string, handle: string, quote: string, width = 100) => ({
  label,
  tally: '70 articles, 10\u202f685 relais',
  width,
  articles: [
    {
      handle,
      quote,
      href: `/2026-11-05/actualites-du-jeudi-5-novembre-2026`,
      day: '2026-11-05',
      avatar: `https://cdn.bsky.app/img/avatar/plain/${handle}/x@jpeg`,
      reposts: 441,
      likes: 1000,
      card: {
        id: `${handle}-2026-11-05`,
        authorName: handle.replace(/\..*$/, ''),
        authorHandle: handle,
        authorAvatarUrl: `https://cdn.bsky.app/img/avatar/plain/${handle}/x@jpeg`,
        body: quote,
        publishedAt: new Date('2026-11-05T09:00:00'),
        metrics: { replies: 0, reposts: 441, likes: 1000 },
        publicationUrl: `/2026-11-05/actualites-du-jeudi-5-novembre-2026`,
      },
    },
  ],
});

const weeks = [
  {
    week: 45,
    label: 'semaine du 2 novembre 2026',
    height: 100,
    leader: 0 as const,
    title: 'semaine du 2 novembre 2026 — 18\u202f616 relais',
    sides: [
      side('Presse établie', 'humanite.fr', 'Cnews expulsée'),
      side('Presse indépendante', 'bonpote.com', 'La pétition', 74),
    ],
    verdict: 'Presse établie, +35 % de relais',
    echo: {
      label: 'la même semaine en 2025',
      sides: [
        side('Presse établie', 'afp.com', 'Un an plus tôt'),
        { label: 'Presse indépendante', tally: 'rien de collecté', width: 0, articles: [] },
      ],
    },
  },
  {
    week: 46,
    label: 'semaine du 9 novembre 2026',
    height: 40,
    leader: 1 as const,
    title: 'semaine du 9 novembre 2026 — 7\u202f400 relais',
    sides: [
      side('Presse établie', 'lemonde.fr', 'Autre semaine'),
      side('Presse indépendante', 'basta.media', 'Autre enquête', 50),
    ],
    verdict: 'relayées à parts égales',
  },
];

const months = [
  {
    index: 11,
    label: 'novembre 2026',
    height: 100,
    leader: 0 as const,
    title: 'novembre 2026 — 42\u202f000 relais',
    sides: [
      side('Presse établie', 'humanite.fr', 'Le mois entier'),
      side('Presse indépendante', 'bonpote.com', 'Le mois vu autrement', 80),
    ],
    verdict: 'Presse établie, +22 % de relais',
  },
];

const props = {
  heading: 'Deux presses, côte à côte',
  note: 'Deux listes.',
  views: [
    { grain: 'week', label: 'Semaine', periods: weeks },
    { grain: 'month', label: 'Mois', periods: months },
  ],
};

describe('TwoPresses — one year at a time, chosen once for the whole review', () => {
  const years = { ...props, years: [2025, 2026], year: 2026 };

  it('offers each year the review was collected for', () => {
    const page = mount(TwoPresses, { props: years });
    const bar = page.find('[data-test="year-switch"]');
    expect(bar.exists()).toBe(true);
    expect(bar.text()).toContain('2025');
    expect(bar.text()).toContain('2026');
  });

  it('marks the year on screen as the one chosen', () => {
    const page = mount(TwoPresses, { props: years });
    const on = page.find('[data-test="year-switch"] .rdp-choice-bar__choice--on');
    expect(on.text()).toContain('2026');
  });

  it('asks the page for the other year when it is pressed', async () => {
    const page = mount(TwoPresses, { props: years });
    const inputs = page.findAll('[data-test="year-switch"] .rdp-choice-bar__input');
    await inputs[0]!.trigger('change');
    expect(page.emitted('year')).toEqual([[2025]]);
  });

  it('says nothing of years where only one was collected', () => {
    const page = mount(TwoPresses, { props: { ...props, years: [2026], year: 2026 } });
    expect(page.find('[data-test="year-switch"]').exists()).toBe(false);
  });
});

describe('TwoPresses', () => {

  it('names the row of steps, so it is not a second unnamed landmark', () => {
    const page = mount(TwoPresses, { props });
    const nav = page.find('nav.rdp-presses__nav');
    expect(nav.exists()).toBe(true);
    expect(nav.attributes('aria-label')).toBeTruthy();
  });
  it('names its main region what the skip link aims at', () => {
    const page = mount(TwoPresses, { props });
    expect(page.find('main').attributes('id')).toBe('contenu-principal');
  });

  it('opens on the reading the page names, and tells it when the reader moves', async () => {
    const page = mount(TwoPresses, { props: { ...props, reading: 'carte' } });
    const buttons = page.findAll('[role="tab"]');
    expect(buttons[1]?.attributes('aria-selected')).toBe('true');
    await buttons[2]?.trigger('click');
    expect(page.emitted('read')?.[0]).toEqual(['sujets']);
  });

  it('reads each quote on the card the rest of the review reads it on', () => {
    const page = mount(TwoPresses, { props });
    const cards = page.findAll('[data-testid="post-card"]');
    expect(cards.length).toBeGreaterThan(1);
    const first = cards[0];
    expect(first?.text()).toContain('humanite.fr');
    expect(first?.text()).toContain('Cnews expulsée');
    expect(first?.find('.rdp-bsky-post__avatar img').attributes('src')).toContain('cdn.bsky.app');
    // Shares and likes, in the bar the daily review uses.
    const metrics = page.findAll('.rdp-metrics-bar')[0]?.text() ?? '';
    expect(metrics).toContain('441');
    expect(metrics).toContain('1');
  });

  it('shows the heading and the note', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('Deux presses, côte à côte');
    expect(page.text()).toContain('Deux listes.');
  });

  it('opens on the first week', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('semaine du 2 novembre 2026');
    expect(page.text()).not.toContain('Autre semaine');
  });

  it('names both press worlds, so neither is the default', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('Presse établie');
    expect(page.text()).toContain('Presse indépendante');
  });

  it('quotes an article from each world', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('Cnews expulsée');
    expect(page.text()).toContain('La pétition');
  });

  it('links each quote to the day it ran', () => {
    const page = mount(TwoPresses, { props });
    const links = page.findAll('a').map((a) => a.attributes('href'));
    expect(links).toContain('/2026-11-05/actualites-du-jeudi-5-novembre-2026');
  });

  it('moves to the next week when asked', async () => {
    const page = mount(TwoPresses, { props });
    await page.find('[data-test="next"]').trigger('click');
    expect(page.text()).toContain('semaine du 9 novembre 2026');
    expect(page.text()).toContain('Autre enquête');
  });

  it('walks the weeks with the arrow keys', async () => {
    const page = mount(TwoPresses, { props, attachTo: document.body });
    await page.find('[data-test="weeks"]').trigger('keydown', { key: 'ArrowRight' });
    expect(page.text()).toContain('semaine du 9 novembre 2026');
    await page.find('[data-test="weeks"]').trigger('keydown', { key: 'ArrowLeft' });
    expect(page.text()).toContain('semaine du 2 novembre 2026');
  });

  it('stops at the first week rather than wrapping', async () => {
    const page = mount(TwoPresses, { props });
    await page.find('[data-test="previous"]').trigger('click');
    expect(page.text()).toContain('semaine du 2 novembre 2026');
  });

  it('stops at the last week rather than wrapping', async () => {
    const page = mount(TwoPresses, { props });
    await page.find('[data-test="next"]').trigger('click');
    await page.find('[data-test="next"]').trigger('click');
    expect(page.text()).toContain('semaine du 9 novembre 2026');
  });

  it('says which world was relayed more', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('Presse établie, +35 % de relais');
  });

  // The review reads one year: a week of the year before, folded under the
  // week on screen, asked the reader to hold two years at once.
  it('reads the week on screen and nothing behind it', () => {
    const page = mount(TwoPresses, { props });
    expect(page.find('[data-test="echo"]').exists()).toBe(false);
    expect(page.text()).not.toContain('la même semaine en 2025');
  });

  it('says plainly when a world published nothing that week', () => {
    const week = weeks[0]!;
    const quiet = {
      ...props,
      views: [
        {
          ...props.views[0],
          periods: [
            {
              ...week,
              sides: [
                week.sides[0],
                { ...week.sides[1], tally: 'rien de collecté', articles: [] },
              ],
            },
          ],
        },
        props.views[1],
      ],
    };
    const page = mount(TwoPresses, { props: quiet });
    expect(page.text()).toContain('rien de collecté');
  });

  it('announces the week it moved to, for a screen reader', async () => {
    const page = mount(TwoPresses, { props });
    await page.find('[data-test="next"]').trigger('click');
    const status = page.find('[role="status"]');
    expect(status.text()).toContain('semaine du 9 novembre 2026');
  });

  it('tells the reader where they are in the year', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('1 / 2');
  });

  it('draws one mark per period, so the whole span is visible at once', () => {
    const page = mount(TwoPresses, { props });
    expect(page.findAll('[data-test="spark"]')).toHaveLength(2);
  });

  it('offers both grains as a choice', () => {
    const page = mount(TwoPresses, { props });
    expect(page.text()).toContain('Regrouper par');
    const labels = page.findAll('.rdp-presses__grain span').map((s) => s.text());
    expect(labels).toEqual(['Semaine', 'Mois']);
  });

  it('shows the months when the month grain is chosen', async () => {
    const page = mount(TwoPresses, { props });
    await page.findAll('input[type="radio"]')[1]!.trigger('change');
    expect(page.text()).toContain('novembre 2026');
    expect(page.text()).toContain('Le mois entier');
    expect(page.findAll('[data-test="spark"]')).toHaveLength(1);
  });

  it('names the step buttons for the grain in use', async () => {
    const page = mount(TwoPresses, { props });
    expect(page.find('[data-test="next"]').text()).toBe('Semaine suivante');
    await page.findAll('input[type="radio"]')[1]!.trigger('change');
    expect(page.find('[data-test="next"]').text()).toBe('Mois suivant');
  });

  it('does not strand the reader past the end of a shorter grain', async () => {
    const page = mount(TwoPresses, { props });
    await page.find('[data-test="next"]').trigger('click');
    await page.findAll('input[type="radio"]')[1]!.trigger('change');
    expect(page.text()).toContain('novembre 2026');
    expect(page.text()).toContain('1 / 1');
  });

  it('scales each week mark by what that week drew', () => {
    const page = mount(TwoPresses, { props });
    const marks = page.findAll('[data-test="spark"]');
    // Week 45 drew 10685 + 7931, week 46 drew less, so the first is the taller.
    expect(marks[0]?.attributes('style')).toContain('100%');
  });

  it('colours each week mark by the press that led it', () => {
    const page = mount(TwoPresses, { props });
    const marks = page.findAll('[data-test="spark"]');
    expect(marks[0]?.classes().join(' ')).toContain('rdp-presses__spark--0');
  });

  it('jumps to a week when its mark is chosen', async () => {
    const page = mount(TwoPresses, { props });
    await page.findAll('[data-test="spark"]')[1]!.trigger('click');
    expect(page.text()).toContain('semaine du 9 novembre 2026');
  });

  it('offers one slider for the whole span, not 95 tab stops', async () => {
    const page = mount(TwoPresses, { props });
    const slider = page.find('input[type="range"]');
    expect(slider.attributes('max')).toBe('1');
    expect(slider.attributes('aria-label')).toContain('Semaine');
    await slider.setValue('1');
    expect(page.text()).toContain('semaine du 9 novembre 2026');
  });

  it('marks the week being read, for anyone scanning the strip', () => {
    const page = mount(TwoPresses, { props });
    const marks = page.findAll('[data-test="spark"]');
    expect(marks[0]?.attributes('aria-current')).toBe('true');
    expect(marks[1]?.attributes('aria-current')).toBeUndefined();
  });

  it('gives each bar a width so the two share one scale', () => {
    const page = mount(TwoPresses, { props });
    const bars = page.findAll('[data-test="bar"]');
    expect(bars[0]?.attributes('style')).toContain('100%');
    expect(bars[1]?.attributes('style')).toContain('74%');
  });
});

describe('TwoPresses — the review’s three readings', () => {
  const withReadings = () =>
    mount(TwoPresses, {
      props,
      slots: {
        map: '<figure class="a-map">la carte</figure>',
        topics: '<table class="a-table"><caption>les sujets</caption></table>',
      },
    });

  it('offers the three readings as tabs', () => {
    expect(withReadings().findAll('[role="tab"]').map((tab) => tab.text())).toEqual([
      'Chronologie',
      'Carte',
      'Mots-clefs',
    ]);
  });

  it('opens on the weeks, which is the reading the page is named for', () => {
    const page = withReadings();
    expect(page.findAll('[role="tab"]')[0]!.attributes('aria-selected')).toBe('true');
    expect(page.find('[data-test="spark"]').exists()).toBe(true);
  });

  it('holds each reading inside the review’s own main, which has the ground', () => {
    const main = withReadings().find('main.rdp-presses');
    expect(main.find('.a-map').exists()).toBe(true);
    expect(main.find('.a-table').exists()).toBe(true);
  });

  it('shows the map when its tab is chosen', async () => {
    const page = withReadings();
    await page.findAll('[role="tab"]')[1]!.trigger('click');
    const panels = page.findAll('[role="tabpanel"]');
    expect(panels[1]!.attributes('hidden')).toBeUndefined();
    expect(panels[0]!.attributes('hidden')).toBe('until-found');
  });

  it('keeps the position counter with the weeks it counts', () => {
    const timeline = withReadings().findAll('[role="tabpanel"]')[0]!;
    expect(timeline.find('.rdp-presses__position').exists()).toBe(true);
  });

  it('keeps the grain beside the weeks it regroups, not above the map', () => {
    const page = withReadings();
    const timeline = page.findAll('[role="tabpanel"]')[0]!;
    expect(timeline.find('.rdp-presses__grains').exists()).toBe(true);
  });
});

// The page is served with the period the scrubber starts on, and reads the
// rest of the year once a reader asks for it. It can only ask if the review
// says when the reader has moved.
describe('TwoPresses — telling the page a reader has moved', () => {
  const withReadings = () => mount(TwoPresses, { props, attachTo: document.body });
  enableAutoUnmount(afterEach);

  it('says so when the scrubber is dragged', async () => {
    const page = withReadings();
    const slider = page.find('.rdp-presses__slider');

    await slider.setValue('1');

    expect(page.emitted('moved')).toHaveLength(1);
  });

  it('says so when a period is clicked', async () => {
    const page = withReadings();

    await page.findAll('[data-test="spark"]')[1]?.trigger('click');

    expect(page.emitted('moved')).toHaveLength(1);
  });

  it('says so when the arrow keys walk the year', async () => {
    const page = withReadings();

    await page.find('main.rdp-presses').trigger('keydown', { key: 'ArrowRight' });

    expect(page.emitted('moved')).toHaveLength(1);
  });

  it('says nothing when the reader is already at the edge of the year', async () => {
    const page = withReadings();

    await page.find('main.rdp-presses').trigger('keydown', { key: 'ArrowLeft' });

    expect(page.emitted('moved')).toBeUndefined();
  });
});

describe('TwoPresses — the map, given the whole screen', () => {
  const onMap = { ...props, reading: 'carte' };

  // Comments sit inside these rules, so a block is read whole rather than
  // matched as one run of text.
  const blockFor = (selector: string): string => {
    const sheet = styleSheet();
    const at = sheet.indexOf(`${selector} {`);
    if (at < 0) return '';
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

  it('offers the room only where the drawing can use it', () => {
    const map = mount(TwoPresses, { props: onMap });
    expect(map.find('[data-test="spread"]').exists()).toBe(true);

    for (const reading of ['chronologie', 'sujets']) {
      const other = mount(TwoPresses, { props: { ...props, reading } });
      expect(other.find('[data-test="spread"]').exists(), reading).toBe(false);
    }
  });

  it('shows the room it offers, and the way back, as a mark', async () => {
    const page = mount(TwoPresses, { props: onMap });
    const mark = () => page.find('[data-test="spread"] svg');

    expect(mark().exists()).toBe(true);
    expect(mark().attributes('aria-hidden'), 'the name already says it').toBe('true');
    // Four corners pushed outwards, the sign for taking the screen.
    const out = mark().html();

    await page.find('[data-test="spread"]').trigger('click');

    // Pressed, the same corners are drawn pulled back in.
    expect(mark().html(), 'the mark did not turn round').not.toBe(out);
  });

  it('says whether the room is taken, and takes it when pressed', async () => {
    const page = mount(TwoPresses, { props: onMap });
    const button = page.find('[data-test="spread"]');

    expect(button.attributes('aria-pressed')).toBe('false');
    expect(page.find('.rdp-presses').classes()).not.toContain('rdp-presses--spread');

    await button.trigger('click');

    expect(button.attributes('aria-pressed')).toBe('true');
    expect(page.find('.rdp-presses').classes()).toContain('rdp-presses--spread');
  });

  it('gives the room back when the reader leaves the map', async () => {
    const page = mount(TwoPresses, { props: onMap });
    await page.find('[data-test="spread"]').trigger('click');
    expect(page.find('.rdp-presses').classes()).toContain('rdp-presses--spread');

    await page.setProps({ reading: 'sujets' });

    expect(page.find('.rdp-presses').classes()).not.toContain('rdp-presses--spread');
  });

  it('widens the measure the whole review is read down', () => {
    // The frame holds the measure, so one rule widens the review and
    // everything standing in it, the drawing included.
    expect(blockFor('.rdp-review-frame:has(.rdp-presses--spread)')).toMatch(/--review-measure: 100%/);
  });

  it('draws the control across the width it is offering', () => {
    expect(blockFor('.rdp-presses__spread')).toMatch(/inline-size: 100%/);
    // Below the measure there is no room to offer, so nothing is offered.
    expect(blockFor('@media (width < 1100px)')).toMatch(
      /\.rdp-presses__spread \{[^}]*display: none/,
    );
  });
});

describe('TwoPresses — what the counts are counts of', () => {
  it('names where the figures come from, and what they leave out', () => {
    const page = mount(TwoPresses, { props });
    const about = page.find('[data-test="about"]');

    expect(about.exists()).toBe(true);
    expect(about.element.tagName).toBe('SECTION');
    expect(about.find('h2').text()).toBe('À propos');

    const said = about.text();
    // The two things a reader has to know before reading a number here.
    expect(said, 'the daily ten are not named').toMatch(/dix publications les plus relayées de chaque jour/);
    expect(said, 'the gap is not owned').toMatch(/exhaustif/);
  });

  // A reader who presses a count of 149 and is shown 44 publications has met
  // the difference between a cluster and a word, and nothing on the page
  // explained it to them.
  it('says what a subject is, so a count that opens fewer makes sense', () => {
    const page = mount(TwoPresses, { props });
    const said = page.find('[data-test="about"]').text();

    expect(said, 'grouping by subject is not explained').toMatch(/regroup|rapproch/i);
    expect(said, 'the gap between the count and the list is not owned').toMatch(
      /ne (disent|contiennent) pas/i,
    );
  });

  it('stands under the three readings rather than inside one', () => {
    const page = mount(TwoPresses, { props });
    const about = page.find('[data-test="about"]');

    expect(about.element.closest('[role="tabpanel"]'), 'the note is shut inside a reading').toBe(null);
  });
});
