import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { PressPeriod } from '../../../utils/two-presses';
import {
  handing,
  nothing,
  refusing,
  serverGlobals,
  type Handler,
  type StubEvent,
} from '../../../test/nitro';

/** What this endpoint answers with: the two presses over the year read. */
type TwoPresses = {
  span: { from: string; to: string };
  presses: { list: string; label: string }[];
  weeks: PressPeriod[];
  months: PressPeriod[];
};

const period = (grain: 'week' | 'month', year: number, index: number): PressPeriod => ({
  grain,
  year,
  index,
  start: '2026-12-21',
  sides: [
    {
      articles: [{ handle: 'a.fr', text: 'un titre', day: '2026-12-21', engagement: 9, reposts: 5, likes: 4 }],
      articles_count: 40,
      engagement: 900,
    },
    {
      articles: [{ handle: 'b.fr', text: 'un autre', day: '2026-12-22', engagement: 7, reposts: 4, likes: 3 }],
      articles_count: 12,
      engagement: 300,
    },
  ],
});

const whole: TwoPresses = {
  span: { from: '2025-01-06', to: '2026-12-21' },
  presses: [
    { list: 'presse-francaise', label: 'Médias français' },
    { list: 'medias-societaires-coop-medias', label: 'Coop-médias' },
  ],
  weeks: [period('week', 2025, 52), period('week', 2026, 52)],
  months: [period('month', 2026, 12)],
};

const headers: Record<string, string> = {};

beforeEach(() => {
  vi.resetModules();
  vi.doMock('../../utils/year-review-bundle', () => ({ readTwoPresses: async () => whole }));
  serverGlobals.defineEventHandler = (handler) => handler;
  serverGlobals.getQuery = (event: StubEvent) => event.__query ?? {};
  serverGlobals.setResponseHeader = (_event: StubEvent, name: string, value: string) => {
    headers[name] = value;
  };
  serverGlobals.createError = (e) => refusing(e.statusMessage ?? 'err', e.statusCode);
});

afterEach(() => {
  delete serverGlobals.defineEventHandler;
  delete serverGlobals.getQuery;
  delete serverGlobals.setResponseHeader;
  delete serverGlobals.createError;
});

const call = async (query: Record<string, string> = {}): Promise<TwoPresses> => {
  const handler = (await import('./deux-presses.get')).default as Handler<TwoPresses>;
  return handing(handler, { ...nothing(), __query: query });
};

describe('GET /api/revue-de-l-annee/deux-presses', () => {
  it('serves the whole year by default, quotes and all', async () => {
    const body = await call();

    expect(body.weeks[0].sides[0].articles).toHaveLength(1);
    expect(body.weeks[1].sides[0].articles).toHaveLength(1);
  });

  // The page is served with this one: the figures of every period, and the
  // quotes only of the week on screen and the week it echoes.
  it('serves the reading on screen when asked for an opening', async () => {
    const body = await call({ ouverture: '1' });

    expect(body.weeks[0].sides[0].articles).toHaveLength(1);
    expect(body.months[0].sides[0].articles).toHaveLength(1);
    expect(body.weeks.map((w) => w.sides[0].articles_count)).toEqual([40, 40]);
  });

  it('opens on the first week of the year the review reads', async () => {
    const wider = {
      ...whole,
      weeks: [period('week', 2025, 10), period('week', 2026, 1), period('week', 2026, 52)],
    };
    vi.doMock('../../utils/year-review-bundle', () => ({ readTwoPresses: async () => wider }));
    vi.resetModules();

    const body = await call({ ouverture: '1', annee: '2026' });

    expect(body.weeks[1].sides[0].articles).toHaveLength(1);
    expect(body.weeks[2].sides[0].articles).toEqual([]);
  });

  it('leaves the quotes of the rest of the year out of that opening', async () => {
    const wider = {
      ...whole,
      weeks: [period('week', 2025, 52), period('week', 2026, 10), period('week', 2026, 52)],
    };
    vi.doMock('../../utils/year-review-bundle', () => ({ readTwoPresses: async () => wider }));
    vi.resetModules();

    const body = await call({ ouverture: '1' });

    expect(body.weeks[0].sides[0].articles).toHaveLength(1);
    expect(body.weeks[1].sides[0].articles).toEqual([]);
    expect(body.weeks[2].sides[0].articles).toEqual([]);
  });
});
