import type { IncomingMessage, ServerResponse } from 'node:http';
import { getFixture } from '../fixtures/highlights';

const ID = (n: number): string => `019b0000-0000-7000-8000-${String(n).padStart(12, '0')}`;

type State = { read: number; connected: boolean; asked: number; render: object | null; publications: object[] };

// One state for each session, so that tests run side by side.
const states = new Map<string, State>();

const story = (n: number, day: string) => ({
  url: getFixture(day).statuses[n]?.url ?? `https://bsky.app/profile/lemonde.fr/post/${day}-${n}`, outlet: 'lemonde.fr', headline: `Un titre ${n}`, day,
});

const dayBefore = (day: string, by: number): string => new Date(Date.parse(day) - by * 86_400_000).toISOString().slice(0, 10);

const creator = {
  account: 'open-camille',  nickname: 'Camille', username: 'camille', avatar: null, privacyLevels: ['PUBLIC_TO_EVERYONE', 'SELF_ONLY'],
  commentsOff: false, duetsOff: true, stitchesOff: false, mostSeconds: 300,
};

/** The API's studio, for a session whose name says how it starts. */
export async function answerStudio(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  const parts: Buffer[] = [];
  for await (const part of req) parts.push(part as Buffer);
  const body = parts.length === 0 ? {} : JSON.parse(Buffer.concat(parts).toString('utf8'));
  const say = (status: number, said?: object): void => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(said === undefined ? '' : JSON.stringify(said));
  };

  const session = String(req.headers['x-studio-session'] ?? '');
  if (!session.startsWith('e2e-')) return say(401, { code: 'signed-out' });
  const state = states.get(session) ?? { read: 0, connected: session.includes('connected'), asked: 0, render: null, publications: [] };
  states.set(session, state);

  const path = url.pathname.replace('/api/studio/', '');
  switch (`${req.method} ${path.replace(/[0-9a-f-]{36}/, ':id')}`) {
    case 'GET account':
      return say(200, { did: 'did:plc:me', handle: 'camille.example', tiktok: state.connected });
    case 'GET posts': {
      state.read += 1;
      if (session.includes('slow')) await new Promise((done) => setTimeout(done, 1_200));
      if (session.includes('once') && state.read === 1) return say(502, { code: 'bluesky-unavailable' });
      if (session.includes('down') && [2, 3].includes(state.read)) return say(502, { code: 'bluesky-unavailable' });
      const days = Number(url.searchParams.get('days') ?? 1);
      const day = url.searchParams.get('day') ?? '';
      const posts = Array.from({ length: days * 3 }, (_, n) => ({
        uri: `at://me/${n}`, text: `Mes mots ${n + 1}`, at: '2026-12-31T12:00:00Z', pictures: n === 0 ? 1 : 0,
        name: 'Camille', handle: 'camille.example', avatar: null, images: [], metrics: { replies: 0, reposts: 12, likes: 34 }, story: story(n % 3, dayBefore(day, Math.floor(n / 3))),
      }));

      const stories = [...posts.map((post) => post.story), story(99, day)];
      // Someone who comments on the last story once the page has been read.
      if (session.includes('writes') && state.read > 1) {
        posts.push({ uri: 'at://me/late', text: 'Mes mots tardifs', at: '2027-01-01T12:00:00Z', pictures: 0, name: 'Camille', handle: 'camille.example', avatar: null, images: [], metrics: { replies: 0, reposts: 0, likes: 0 }, story: story(99, day) });
      }

      return say(200, { fewest: 6, most: 10, stories, posts });
    }
    case 'GET renders/latest':
      return say(200, { render: state.render });
    case 'POST renders':
      state.render = { id: ID(1), state: 'queued', place: 2, list: body.list, day: body.day, video: null, endsAt: null, body };

      return say(201, state.render);
    case 'GET renders/:id':
      state.render = { ...state.render, state: 'ready', place: null, video: 'https://videos.example.test/v.mp4', endsAt: 1_900_000_000 };

      return say(200, state.render);
    case 'GET tiktok/creator':
      state.asked += 1;
      if (session.includes('withdrawn')) return say(409, { code: 'tiktok-disconnected' });

      return say(200, creator);
    case 'DELETE tiktok/connection':
      Object.assign(state, { connected: false, render: null });

      return say(200, { confirmed: false });
    case 'POST publications': {
      if (body.account !== creator.account) return say(400, { code: 'bad-request' });
      const publication = {
        id: ID(100 + state.publications.length), state: body.at === null ? 'processing' : 'scheduled', reason: null, scheduled: body.at !== null,
        dueAt: body.at ?? 1_798_884_000, zone: body.zone, description: body.description, privacyLevel: body.privacyLevel, postId: null, body,
      };
      state.publications.unshift(publication);
      state.render = null;
      // Taken, and the answer lost on the way.
      if (session.includes('lost')) return say(504);

      return say(201, publication);
    }
    case 'GET publications':
      return say(200, { publications: state.publications });
    case 'GET publications/:id':
      Object.assign(state.publications[0], { state: 'published', postId: '75' });

      return say(200, state.publications[0]);
    case 'DELETE publications/:id':
      Object.assign(state.publications[0], { state: 'cancelled' });
      state.render = { id: ID(1), state: 'ready', place: null, list: 'fr', day: '2027-01-01', video: 'https://videos.example.test/v.mp4', endsAt: 1_900_000_000 };

      return say(204);
    default:
      return say(404, { code: 'not-found' });
  }
}
