import { describe, expect, it } from 'vitest';

import { cheerioHtmlReader } from './cheerioHtmlReader.ts';
import { customHtmlReader } from './customHtmlReader.ts';
import { gatherEvidence, MOST_BYTES_READ, type Fetcher } from './gather.ts';
import { publicFetch } from './publicFetch.ts';
import { THREADS, TIKTOK } from './platforms.ts';

const redirect = (location: string): Response =>
  new Response(null, { status: 302, headers: { location } });
const PUBLIC = async (): Promise<string[]> => ['93.184.216.34'];

describe('a crawl following a publisher’s redirects', () => {
  const answering = (pages: Record<string, () => Response>) => {
    const asked: string[] = [];
    const fetchImpl: Fetcher = async (url, init) => {
      asked.push(url);
      expect(init?.redirect).toBe('manual');
      return pages[url]?.() ?? new Response('', { status: 404 });
    };
    return { asked, fetchImpl };
  };

  it('follows one to another domain of the publisher’s', async () => {
    const { fetchImpl } = answering({
      'https://auposte.fr/': () => redirect('https://auposte.media/'),
      'https://auposte.media/': () => redirect('/accueil'),
      'https://auposte.media/accueil': () => new Response('Au Poste'),
    });
    const page = await publicFetch('https://auposte.fr/', {}, { fetchImpl, addressesOf: PUBLIC });
    expect(await page.text()).toBe('Au Poste');
  });

  it.each([
    ['plain http', 'http://example.org/'],
    ['the loopback', 'https://127.0.0.1/'],
    ['the loopback in IPv6', 'https://[::1]/'],
    ['a link-local address', 'https://169.254.169.254/latest/meta-data'],
    ['another scheme', 'ftp://example.org/'],
  ])('stops at %s', async (_name, location) => {
    const { asked, fetchImpl } = answering({ 'https://example.org/': () => redirect(location) });
    await expect(
      publicFetch('https://example.org/', {}, { fetchImpl, addressesOf: PUBLIC }),
    ).rejects.toThrow(/refus/i);
    expect(asked).toEqual(['https://example.org/']);
  });

  it.each(['10.0.0.8', '172.20.1.1', '192.168.1.4', '100.64.0.1', '::ffff:127.0.0.1', 'fd00::1'])(
    'stops at a name that resolves to %s',
    async (address) => {
      const { asked, fetchImpl } = answering({});
      const addressesOf = async (): Promise<string[]> => ['93.184.216.34', address];
      await expect(
        publicFetch('https://inside.example/', {}, { fetchImpl, addressesOf }),
      ).rejects.toThrow(/refus/i);
      expect(asked).toEqual([]);
    },
  );

  it('gives up on redirects that go round', async () => {
    const { asked, fetchImpl } = answering({ 'https://loop.example/': () => redirect('/') });
    await expect(
      publicFetch('https://loop.example/', {}, { fetchImpl, addressesOf: PUBLIC }),
    ).rejects.toThrow(/redirect/i);
    expect(asked.length).toBeLessThan(12);
  });
});

describe('a page larger than any page', () => {
  it('is read up to a limit, and what was read still counts', async () => {
    let sent = 0;
    let cancelled = false;
    const chunk = new Uint8Array(1024 * 1024).fill(32);
    const endless = (): Response =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode('<a href="https://threads.net/@propublica">x</a>'),
            );
          },
          pull(controller) {
            sent += chunk.length;
            if (sent > MOST_BYTES_READ * 4) controller.close();
            else controller.enqueue(chunk);
          },
          cancel() {
            cancelled = true;
          },
        }),
      );
    const evidence = await gatherEvidence('propublica.org', [THREADS], async (url) =>
      url === 'https://propublica.org/' ? endless() : new Response('', { status: 404 }),
    );
    expect(evidence.get('threads')?.declarations.map((d) => d.username)).toEqual(['propublica']);
    expect(cancelled).toBe(true);
    expect(sent).toBeLessThan(MOST_BYTES_READ * 2);
  });
});

describe('a page written to exhaust its reader', () => {
  it('is read in good time however many lists it opens and never closes', () => {
    const page = '"sameAs":['.repeat(200_000);
    const started = performance.now();
    expect(customHtmlReader.sameAsUsernames(page, TIKTOK)).toEqual([]);
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  it('is read however deep it is nested', () => {
    const page = `${'<b>'.repeat(12_000)}<a href="https://threads.net/@deep">x</a>`;
    expect(cheerioHtmlReader.usernamesIn(page, THREADS)).toEqual(['deep']);
  });

  it('counts as a page that failed when its reader gives up on it', async () => {
    const broken = {
      ...customHtmlReader,
      usernamesIn: () => {
        throw new RangeError('Maximum call stack size exceeded');
      },
    };
    const evidence = await gatherEvidence(
      'propublica.org', [THREADS], async () => new Response('page'), [], broken,
    );
    expect(evidence.get('threads')?.pagesRead).toEqual([]);
    expect(evidence.get('threads')?.pagesFailed).toContain('https://propublica.org/');
  });
});
