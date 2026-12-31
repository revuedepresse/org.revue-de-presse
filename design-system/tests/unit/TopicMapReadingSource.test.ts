// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mount } from '@vue/test-utils';
import TopicMapReading from '../../src/components/TopicMapReading.vue';

const card = {
  id: '1',
  authorName: 'Arrêt sur images',
  authorHandle: 'arretsurimages.net',
  body: 'Une enquête sur la justice',
  publishedAt: new Date('2026-03-04T07:46:12'),
  metrics: { replies: 0, reposts: 0, likes: 0 },
};

describe('a source names its account, and leads to it', () => {
  it('writes the handle with an @ and links it to the account', () => {
    const page = mount(TopicMapReading, {
      props: {
        at: { name: 'arretsurimages.net', articles: 7, keywords: [], about: 'presse' },
        press: 'arretsurimages.net',
        cards: [card],
        asked: true,
      },
    });

    const link = page.get('[data-test="reading-source"]');
    expect(link.text()).toBe('@arretsurimages.net');
    expect(link.attributes('href')).toBe('https://bsky.app/profile/arretsurimages.net');
  });

  it('leaves a keyword as a word, with no @ and no link', () => {
    const page = mount(TopicMapReading, {
      props: {
        at: { name: 'justice', articles: 7, keywords: ['justice'], about: 'mot-clef' },
        cards: [card],
        asked: true,
      },
    });

    expect(page.find('[data-test="reading-source"]').exists()).toBe(false);
    expect(page.get('.rdp-topic-map__reading-name').text()).toContain('justice');
    expect(page.get('.rdp-topic-map__reading-name').text()).not.toContain('@');
  });

  it('underlines the name with dashes, keyword or source alike', () => {
    const sheet = readFileSync(
      join(__dirname, '../../src/styles/components.css'),
      'utf8',
    );
    const at = sheet.indexOf('.rdp-topic-map__reading-word,');
    expect(at, 'the word and the source share a rule').toBeGreaterThan(-1);
    const rule = sheet.slice(at, sheet.indexOf('}', at) + 1);
    expect(rule).toContain('.rdp-topic-map__reading-source');
    expect(rule).toMatch(/text-decoration:[^;]*underline[^;]*dashed/);
  });
});
