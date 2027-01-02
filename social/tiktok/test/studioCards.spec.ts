import { mkdtemp, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { cardPage, localeOf } from '../src/studio/cardPage.ts';
import { authorOf, fetchPicture, MOST_BYTES, type Card } from '../src/studio/cards.ts';
import { dailyRunIsOn, endDailyRun, startDailyRun } from '../src/studio/dailyRun.ts';
import { jobsOf, type Jobs } from '../src/studio/jobs.ts';
import { scrollMsFor } from '../src/render/scrollChoreo.ts';
import { planStudio, TALLEST_PX } from '../src/studio/renderStudio.ts';
import { siteList, siteLooks, type DrawList, type Locale } from '../src/studio/siteCard.ts';
import { work } from '../src/studio/work.ts';

const card = (over: Partial<Card> = {}): Card => ({
  name: 'Camille', handle: 'camille.example.org', avatar: null, at: new Date('2027-01-01T12:00:00Z'), metrics: { replies: 0, reposts: 12, likes: 34 }, text: 'Mes mots', outlet: 'lemonde.fr', headline: 'Un titre', pictures: [], ...over,
});
const ID = '019b0000-0000-7000-8000-000000000001';

describe('a card', () => {
  let draw: DrawList;
  let icons = '';
  beforeAll(async () => { draw = await siteList(); ({ icons } = await siteLooks()); });
  const listOf = (over: Partial<Card>, locale: Locale = 'fr-FR'): Promise<string> =>
    cardPage([card(over)], locale, draw, { style: '', icons: '' }).then((page) => page.slice(page.indexOf('<main>')));
  const words = (html: string): string => html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

  it("is the site's own, with its face, its counts, its picture and its date", async () => {
    const list = await listOf({ avatar: 'data:face', pictures: [{ url: 'data:picture', alt: '' }] });

    expect(list).toContain('class="rdp-app__post-item"><div class="rdp-bsky-post-frame">');
    expect(list).toContain('src="data:face"');
    expect(list).toMatch(/rdp-bsky-post__illustration--unshaped"><img src="data:picture"/);
    expect(words(list)).toMatch(/12 34 .*13:00 · vendredi 1 janvier 2027/);
    for (const [, icon] of list.matchAll(/<use href="#([^"]+)"/g)) expect(icons).toContain(`id="${icon}"`);
  });

  it('writes the date as its edition does', async () => {
    expect(words(await listOf({}, localeOf('us')))).toContain('Friday, January 1, 2027');
    expect(localeOf('coop-medias')).toBe('fr-FR');
  });

  it('escapes everything a person wrote', async () => {
    const list = await listOf({ name: '<b>x</b>', text: '<img src=x onerror=alert(1)>', headline: '"&\'<i>' });

    expect(list).not.toContain('<b>x');
    expect(list).not.toContain('<img src=x');
    expect(list).not.toContain('<i>');
  });

  it('shows no address and nothing of ours', async () => {
    const page = await cardPage([card({ name: 'camille.bsky.social', handle: 'camille.bsky.social' })], 'fr-FR', draw, { style: '', icons: '' });
    const host = /<span class="rdp-bsky-post__card-host">[^<]*<\/span>/;
    const shown = words(page.slice(page.indexOf('<main>')).replace(host, ''));

    expect(page).toContain('.rdp-bsky-post__card-host { display: none; }');
    expect(page).toMatch(host);

    expect(shown).not.toMatch(/bsky\.|lemonde\.fr|https?:|revue/i);
    expect(shown).toMatch(/camille @camille .*Le Monde — Un titre/);
  });

  it.each([
    ['Camille', 'Camille'],
    ['', 'camille.example'],
    ['J. Dupont', 'J. Dupont'],
  ])('names %j as %j', (name, shown) => {
    expect(authorOf(card({ name }))).toBe(shown);
  });
});

describe('a picture', () => {
  const answer = (body: BodyInit, type = 'image/jpeg', status = 200) =>
    vi.fn<typeof fetch>(async () => new Response(body, { status, headers: { 'content-type': type } }));

  it('becomes a data address', async () => {
    const fetcher = answer('abc');

    await expect(fetchPicture('https://cdn.bsky.app/img/a', fetcher)).resolves.toBe('data:image/jpeg;base64,YWJj');
    expect(fetcher.mock.calls[0][1]).toMatchObject({ redirect: 'error' });
  });

  it.each([
    'https://elsewhere.org/img/a',
    'https://cdn.bsky.app.evil.org/img/a',
    'https://cdn.bsky.app/img/../other',
    'http://cdn.bsky.app/img/a',
    'file:///etc/passwd',
  ])('is never fetched from %s', async (url) => {
    const fetcher = answer('abc');

    await expect(fetchPicture(url, fetcher)).rejects.toThrow('elsewhere');
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('is refused when it is something else, or too heavy', async () => {
    await expect(fetchPicture('https://cdn.bsky.app/img/a', answer('<svg/>', 'image/svg+xml'))).rejects.toThrow('not a picture');
    await expect(fetchPicture('https://cdn.bsky.app/img/a', answer('', 'image/png', 404))).rejects.toThrow('not a picture');
    await expect(fetchPicture('https://cdn.bsky.app/img/a', answer(new Uint8Array(MOST_BYTES + 1)))).rejects.toThrow('too heavy');
  });
});

describe('the pan', () => {
  it('goes at the pace of the daily video', () => {
    const plan = planStudio(10_000, 6);

    expect(plan.travelPx).toBe(8_080);
    expect(plan.panFrames / 60).toBeCloseTo(scrollMsFor(8_080 / 2, 6) / 1_000, 1);
  });

  it('never lasts more than a minute', () => {
    expect(planStudio(TALLEST_PX, 10).durationMs).toBeLessThanOrEqual(60_000);
  });
});

describe('the worker', () => {
  const logger = { info: vi.fn(), error: vi.fn() };
  const jobs = (waiting: Card[][]): Jobs & { fail: ReturnType<typeof vi.fn>; deliver: ReturnType<typeof vi.fn> } => ({
    claim: vi.fn(async () => {
      const cards = waiting.shift();
      return cards === undefined ? null : { id: ID, claim: 'c', list: 'fr', cards };
    }),
    deliver: vi.fn(async () => {}),
    fail: vi.fn(async () => {}),
  });

  it('makes what waits, then stops', async () => {
    const queue = jobs([[card()], [card()]]);

    await expect(work({ jobs: queue, render: async () => 'v.mp4', mayGoOn: async () => true, logger })).resolves.toBe(0);
    expect(queue.deliver).toHaveBeenCalledTimes(2);
  });

  it('reports a video it could not make, and goes on', async () => {
    const queue = jobs([[card({ pictures: [{ url: 'x', alt: '' }] })], [card()]]);
    const picture = async () => { throw new Error('gone'); };

    await expect(work({ jobs: queue, render: async () => 'v.mp4', mayGoOn: async () => true, logger, picture })).resolves.toBe(1);
    expect(queue.fail).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: ID, claim: 'c' }));
    expect(queue.deliver).toHaveBeenCalledTimes(1);
  });

  it('makes the video without a face that is gone', async () => {
    const render = vi.fn(async () => 'v.mp4');
    const picture = async () => { throw new Error('gone'); };

    await expect(work({ jobs: jobs([[card({ avatar: 'x' })]]), render, mayGoOn: async () => true, logger, picture })).resolves.toBe(0);
    expect(render).toHaveBeenCalledWith([expect.objectContaining({ avatar: null })], 'fr', expect.any(String));
  });

  it('claims nothing while the daily run is on', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'daily-'));
    await startDailyRun(directory);
    const queue = jobs([[card()]]);
    await work({ jobs: queue, render: async () => 'v', mayGoOn: async () => !(await dailyRunIsOn(directory)), logger });
    expect(queue.claim).not.toHaveBeenCalled();

    await utimes(join(directory, '.daily-run'), new Date(0), new Date(0));
    await expect(dailyRunIsOn(directory)).resolves.toBe(false);
    await startDailyRun(directory);
    await endDailyRun(directory);
    await expect(dailyRunIsOn(directory)).resolves.toBe(false);
  });

  it('asks with its own key alone, and hands back what it claimed', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => new Response(null, { status: 204 }));
    const queue = jobsOf({ baseUrl: 'https://api.example.org', workerKey: 'w', fetcher });
    const job = { id: ID, claim: 'c', list: 'fr', cards: [card()] };

    await expect(queue.claim()).resolves.toBeNull();
    await queue.deliver(job, fileURLToPath(import.meta.url));
    await queue.fail(job);

    const asked = fetcher.mock.calls.map(([url, init]) => {
      const headers = new Headers(init?.headers);
      return [String(url).replace('https://api.example.org/api/studio/jobs/', ''), headers.get('authorization'), headers.get('x-studio-claim')];
    });
    expect(asked).toEqual([['claim', 'Bearer w', null], [`${ID}/video`, 'Bearer w', 'c'], [`${ID}/failure`, 'Bearer w', 'c']]);
  });
});
