// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mount } from '@vue/test-utils';
import TopicMapTable from '../../src/components/TopicMapTable.vue';

const card = {
  id: '1',
  authorName: 'Arrêt sur images',
  authorHandle: 'arretsurimages.net',
  body: 'Une enquête sur la justice',
  publishedAt: new Date('2026-03-04T07:46:12'),
  metrics: { replies: 0, reposts: 0, likes: 0 },
};

const rows = [
  {
    id: 1,
    label: 'justice',
    articles: 7,
    carriers: 1,
    share: 0.5,
    delta: 2,
    direction: 'up' as const,
    years: [
      { year: 2025, articles: 2 },
      { year: 2026, articles: 5 },
    ],
    outlets: [{ handle: 'arretsurimages.net', articles: 7 }],
    othersArticles: 0,
  },
];

describe('wherever a source is named, it is its account', () => {
  it('names the source of an opened list in the table, with an @ and a link', async () => {
    const page = mount(TopicMapTable, {
      props: {
        figureId: 'carte',
        caption: 'Les mots-clefs',
        years: [2025, 2026],
        rows,
        publications: { key: 'sujet-1', posts: [card] },
        locale: 'fr-FR' as const,
      },
    });

    await page.get('[data-test="open-carried"]').trigger('click');

    const link = page.get('[data-test="reading-source"]');
    expect(link.text()).toBe('@arretsurimages.net');
    expect(link.attributes('href')).toBe('https://bsky.app/profile/arretsurimages.net');
  });

  it('underlines a keyword in the table with the same dashes', () => {
    const sheet = readFileSync(join(__dirname, '../../src/styles/components.css'), 'utf8');
    const at = sheet.indexOf('.rdp-topic-map__reading-word,');
    const rule = sheet.slice(at, sheet.indexOf('}', at) + 1);
    expect(rule, 'the table’s keyword shares the rule').toContain('[data-test=\'subject-name\']');
  });
});

describe('a handle written anywhere leads to the account', () => {
  it('links every @handle it prints to that account on Bluesky', () => {
    const dir = join(__dirname, '../../src/components');
    const written = readdirSync(dir)
      .filter((file) => file.endsWith('.vue'))
      .map((file) => [file, readFileSync(join(dir, file), 'utf8')] as const)
      .filter(([, text]) => /@\{\{/.test(text));

    expect(written.length, 'a source is named somewhere').toBeGreaterThan(0);

    // An @ without the address it stands for is a decoration: a reader who
    // sees a handle is one press from the account it names.
    const blind = written
      .filter(([, text]) => !text.includes('https://bsky.app/profile/'))
      .map(([file]) => file);
    expect(blind).toEqual([]);
  });
});
