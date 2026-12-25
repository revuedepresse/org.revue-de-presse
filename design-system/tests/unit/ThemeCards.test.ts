// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');
const componentPath = join(root, 'src/components/ThemeCards.vue');

const card = (topic: string, position: string, answer: 'left' | 'right' | 'level') => ({
  topic,
  position,
  question: 'Quelle année a le plus relayé ce thème ?',
  choices: [
    { label: '2025', correct: answer === 'left' || answer === 'level' },
    { label: '2026', correct: answer === 'right' || answer === 'level' },
  ],
  answer,
  sides: [
    {
      year: '2025',
      count: '54 310',
      articles: '120 articles',
      width: 100,
      headline: {
        quote: '« Ce que 2025 a le plus relayé. »',
        source: '— lemonde.fr',
        href: '/2025-06-16/actualites-du-x',
        day: '2025-06-16',
      },
    },
    { year: '2026', count: '29 263', articles: '80 articles', width: 54 },
  ],
  verdict: '+86 % en 2025',
});

const props = {
  heading: '2025 ou 2026 ?',
  note: 'Un thème à la fois.',
  cards: [
    card('Conflit Gaza', '1 / 3', 'left'),
    card('Justice', '2 / 3', 'level'),
    card('Seul en 2026', '3 / 3', 'right'),
  ],
};

async function render(overrides: Record<string, unknown> = {}): Promise<string> {
  const { createSSRApp, h } = await import('vue');
  const { renderToString } = await import('vue/server-renderer');
  const component = (await import(/* @vite-ignore */ componentPath)).default;
  return renderToString(createSSRApp({ render: () => h(component, { ...props, ...overrides }) }));
}

async function mount() {
  const { mount } = await import('@vue/test-utils');
  const component = (await import(/* @vite-ignore */ componentPath)).default;
  return mount(component, { props });
}

describe('ThemeCards', () => {
  it('shows one theme at a time, not all of them', async () => {
    const html = await render();
    expect(html).toContain('Conflit Gaza');
    expect(html).not.toContain('Seul en 2026');
  });

  it('says how far through the reader is', async () => {
    expect(await render()).toContain('1 / 3');
  });

  it('asks before it tells: no numbers until the reader answers', async () => {
    const html = await render();
    expect(html).toContain('Quelle année a le plus relayé ce thème ?');
    expect(html).not.toContain('54 310');
    expect(html).not.toContain('+86 % en 2025');
  });

  it('offers both years as real buttons', async () => {
    const wrapper = await mount();
    const choices = wrapper.findAll('.rdp-card__choice');
    expect(choices).toHaveLength(2);
    expect(choices.map((c) => c.text())).toEqual(['2025', '2026']);
  });
});

describe('ThemeCards — answering', () => {
  it('reveals both years once a year is chosen', async () => {
    const wrapper = await mount();
    await wrapper.findAll('.rdp-card__choice')[0]?.trigger('click');
    expect(wrapper.text()).toContain('54 310');
    expect(wrapper.text()).toContain('29 263');
    expect(wrapper.text()).toContain('+86 % en 2025');
  });

  it('says whether the guess was right', async () => {
    const wrapper = await mount();
    await wrapper.findAll('.rdp-card__choice')[0]?.trigger('click');
    expect(wrapper.find('.rdp-card__judgement').text()).toContain('Bien vu');
  });

  it('says what the answer was when the guess was wrong', async () => {
    const wrapper = await mount();
    await wrapper.findAll('.rdp-card__choice')[1]?.trigger('click');
    const judgement = wrapper.find('.rdp-card__judgement').text();
    expect(judgement).toContain('2025');
    expect(judgement).not.toContain('Bien vu');
  });

  it('counts no answer wrong on a theme the two years shared evenly', async () => {
    const wrapper = await mount();
    await wrapper.find('.rdp-card__next').trigger('click');
    await wrapper.findAll('.rdp-card__choice')[1]?.trigger('click');
    expect(wrapper.find('.rdp-card__judgement').text()).toContain('Bien vu');
  });

  it('lets a reader skip the guess and just read the answer', async () => {
    const wrapper = await mount();
    await wrapper.find('.rdp-card__skip').trigger('click');
    expect(wrapper.text()).toContain('54 310');
    // Skipping is not a wrong guess.
    expect(wrapper.find('.rdp-card__judgement').exists()).toBe(false);
  });

  it('announces the reveal in a region that was there on load', async () => {
    const wrapper = await mount();
    expect(wrapper.find('[role="status"]').exists()).toBe(true);
    await wrapper.findAll('.rdp-card__choice')[0]?.trigger('click');
    expect(wrapper.find('[role="status"]').text()).toContain('+86 % en 2025');
  });

  it('keeps the score of the guesses actually made', async () => {
    const wrapper = await mount();
    expect(wrapper.find('.rdp-cards__score').text()).toContain('0');
    await wrapper.findAll('.rdp-card__choice')[0]?.trigger('click');
    expect(wrapper.find('.rdp-cards__score').text()).toContain('1');
  });

  it('cannot be answered twice', async () => {
    const wrapper = await mount();
    await wrapper.findAll('.rdp-card__choice')[0]?.trigger('click');
    expect(wrapper.findAll('.rdp-card__choice')).toHaveLength(0);
  });
});

describe('ThemeCards — moving between themes', () => {
  it('moves to the next theme and back', async () => {
    const wrapper = await mount();
    await wrapper.find('.rdp-card__next').trigger('click');
    expect(wrapper.text()).toContain('Justice');
    await wrapper.find('.rdp-card__previous').trigger('click');
    expect(wrapper.text()).toContain('Conflit Gaza');
  });

  it('offers no way back from the first theme, nor on past the last', async () => {
    const wrapper = await mount();
    expect(wrapper.find('.rdp-card__previous').attributes('disabled')).toBeDefined();
    await wrapper.find('.rdp-card__next').trigger('click');
    await wrapper.find('.rdp-card__next').trigger('click');
    expect(wrapper.find('.rdp-card__next').attributes('disabled')).toBeDefined();
  });

  it('remembers an answer already given when the reader comes back', async () => {
    const wrapper = await mount();
    await wrapper.findAll('.rdp-card__choice')[0]?.trigger('click');
    await wrapper.find('.rdp-card__next').trigger('click');
    await wrapper.find('.rdp-card__previous').trigger('click');
    expect(wrapper.text()).toContain('54 310');
    expect(wrapper.findAll('.rdp-card__choice')).toHaveLength(0);
  });

  it('walks the themes with the arrow keys', async () => {
    const wrapper = await mount();
    await wrapper.find('.rdp-cards').trigger('keydown', { key: 'ArrowRight' });
    expect(wrapper.text()).toContain('Justice');
    await wrapper.find('.rdp-cards').trigger('keydown', { key: 'ArrowLeft' });
    expect(wrapper.text()).toContain('Conflit Gaza');
  });

  it('links a year’s own article to the day it ran', async () => {
    const wrapper = await mount();
    await wrapper.find('.rdp-card__skip').trigger('click');
    const link = wrapper.find('.rdp-card__source a');
    expect(link.attributes('href')).toBe('/2025-06-16/actualites-du-x');
  });
});
