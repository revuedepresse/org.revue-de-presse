import { mkdtemp, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { cardPage } from '../src/studio/cardPage.ts';
import { authorOf, fetchPicture, MOST_BYTES, type Card } from '../src/studio/cards.ts';
import { dailyRunIsOn, endDailyRun, startDailyRun } from '../src/studio/dailyRun.ts';
import { jobsOf, type Jobs } from '../src/studio/jobs.ts';
import { planStudio } from '../src/studio/renderStudio.ts';
import { work } from '../src/studio/work.ts';

const card = (over: Partial<Card> = {}): Card => ({
  name: 'Camille', handle: 'camille.example.org', text: 'Mes mots', outlet: 'lemonde.fr', headline: 'Un titre', pictures: [], ...over,
});
const ID = '019b0000-0000-7000-8000-000000000001';

describe('a card', () => {
  it('escapes everything a person wrote', () => {
    const page = cardPage([card({ name: '<b>x</b>', text: '<img src=x onerror=alert(1)>', headline: '"&\'' })]);

    expect(page).not.toContain('<b>x');
    expect(page).not.toContain('<img src=x');
    expect(page).toContain('&quot;&amp;&#39;');
  });

  it('shows no handle, no address and nothing of ours', () => {
    const page = cardPage([card({ name: 'camille.bsky.social', handle: 'camille.bsky.social' })]);

    expect(page).not.toMatch(/bsky|lemonde\.fr|https?:|revue/i);
    expect(page).toContain('<h2>camille</h2>');
    expect(page).toContain('Le Monde');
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
  it.each([2_500, 5_400, 16_000])('lasts one minute over %i pixels', (height) => {
    const plan = planStudio(height);

    expect(plan.totalFrames).toBe(3_600);
    expect(plan.travelPx).toBe(height - 1_920);
  });
});

describe('the worker', () => {
  const logger = { info: vi.fn(), error: vi.fn() };
  const jobs = (waiting: Card[][]): Jobs & { fail: ReturnType<typeof vi.fn>; deliver: ReturnType<typeof vi.fn> } => ({
    claim: vi.fn(async () => {
      const cards = waiting.shift();
      return cards === undefined ? null : { id: ID, claim: 'c', cards };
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
    const job = { id: ID, claim: 'c', cards: [card()] };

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
