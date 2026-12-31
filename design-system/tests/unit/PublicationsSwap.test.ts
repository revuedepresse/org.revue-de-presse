// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { nextTick } from 'vue';
import { mount } from '@vue/test-utils';
import TopicPublicationsList from '../../src/components/TopicPublicationsList.vue';

const post = (id: string, body: string) => ({
  id,
  authorName: 'Arrêt sur images',
  authorHandle: 'arretsurimages.net',
  body,
  publishedAt: new Date('2026-03-04T07:46:12'),
  metrics: { replies: 0, reposts: 0, likes: 0 },
});

const list = (props: Record<string, unknown> = {}) =>
  mount(TopicPublicationsList, {
    props: {
      listId: 'carte-sujet-1',
      cards: [post('1', 'une enquête sur la justice')],
      words: ['justice'],
      asked: true,
      locale: 'fr-FR' as const,
      ...props,
    },
  });

describe('a list that changes under a reader', () => {
  it('stays the element it was, so the cards change in one step', async () => {
    const page = list();
    const before = page.get('[data-test="publications"]').element;

    await page.setProps({ cards: [post('2', 'le climat en justice')] });

    // A fresh element starts the fade again, and a fade with nothing fading
    // out under it leaves the panel blank for its length: the reader sees the
    // old list go, a gap, then the new one. The cards simply change instead.
    expect(page.get('[data-test="publications"]').element).toBe(before);
    expect(page.findAll('[data-test="publications"] li')).toHaveLength(1);
    expect(page.get('[data-test="publications"]').text()).toContain('climat');
  });

  it('comes in as a new element when the panel opens on a keyword', async () => {
    // Nothing was listed a moment ago, so there is nothing to fade out: the
    // fade on the way in is what a reader wants here.
    const page = list({ cards: [] });
    expect(page.find('[data-test="publications"]').exists()).toBe(false);

    await page.setProps({ cards: [post('1', 'une enquête sur la justice')] });

    expect(page.find('[data-test="publications"]').exists()).toBe(true);
  });

  it('fades a list in where motion is welcome', () => {
    const sheet = readFileSync(join(__dirname, '../../src/styles/components.css'), 'utf8');
    const at = sheet.indexOf('@media (prefers-reduced-motion: no-preference)');
    expect(at, 'the sheet asks about motion').toBeGreaterThan(-1);
    const motion = sheet.slice(at);
    expect(motion).toContain('.rdp-topic-map__publications {');
    const rule = motion.slice(motion.indexOf('.rdp-topic-map__publications {'));
    expect(rule.slice(0, rule.indexOf('}'))).toMatch(/animation:\s*rdp-publications-in/);
  });
});

describe('a wait too short to show', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('says nothing about an answer that comes back quickly', async () => {
    const page = list({ pending: true });
    vi.advanceTimersByTime(200);
    await nextTick();

    expect(page.find('[data-test="publications-loading"]').exists()).toBe(false);
  });

  it('says it is waiting once the wait is long enough to notice', async () => {
    const page = list({ pending: true });
    vi.advanceTimersByTime(400);
    await nextTick();

    expect(page.find('[data-test="publications-loading"]').exists()).toBe(true);
  });
});
