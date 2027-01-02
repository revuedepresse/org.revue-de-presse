// Mock upstream API server. Both apps' proxies (Nuxt server/api/highlights.get.ts
// and Next app/api/highlights/route.ts) call this to mint tokens and fetch
// highlights, then forward to the browser. Started in globalSetup so it
// catches SSR fetches that page.route() cannot.

import { UPSTREAM_PORT, UPSTREAM_URL } from './upstreamAddress';
import { createServer, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listFromUid } from '@revue-de-presse/addresses/publisher-lists';
import { answerStudio } from './studioUpstream';
import { getFixture } from '../fixtures/highlights';

const HERE = dirname(fileURLToPath(import.meta.url));

// Real bytes at the weight a post's picture arrives in. A placeholder of a
// few bytes would decode instantly and report a stability and a largest
// paint the live page never reaches, so the budgets would pass on a page
// nobody is served.
const PICTURES: Record<string, Buffer> = {
  own: readFileSync(join(HERE, '../fixtures/pictures/own.jpg')),
  link: readFileSync(join(HERE, '../fixtures/pictures/link.jpg')),
};

export { UPSTREAM_PORT, UPSTREAM_URL } from './upstreamAddress';

export function startMockUpstream(): Promise<Server> {
  return new Promise((resolve, reject) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', UPSTREAM_URL);

      if (url.pathname.startsWith('/pictures/')) {
        const picture = url.pathname.includes('link') ? PICTURES.link : PICTURES.own;

        res.writeHead(200, { 'content-type': 'image/jpeg', 'content-length': String(picture.length) });
        res.end(picture);
        return;
      }

      // POST /api/token — token mint endpoint
      if (url.pathname === '/api/token' && req.method === 'POST') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({
          access_token: `mock-token-${Date.now()}`,
          token_type: 'Bearer',
          expires_in: 3600,
        }));
        return;
      }

      if (url.pathname.startsWith('/api/studio/')) {
        void answerStudio(req, res, url);
        return;
      }

      // GET /api/highlights — Hydra collection. The apps' proxy code adapts
      // this back to the legacy { aggregates, statuses, version } shape.
      if (url.pathname === '/api/highlights' && req.method === 'GET') {
        const startDate = url.searchParams.get('startDate') ?? '2026-05-01';
        const fixture = getFixture(startDate);
        // Tag the posts of a list other than the French media with that list,
        // so tests can tell which list the API was asked for, even when the
        // request was made by the server while rendering the page. A uid is
        // resolved here, as the API resolves it, so a test reads the name.
        const asked = url.searchParams.get('list');
        const list = asked === null ? null : (listFromUid(asked) ?? asked);
        const hydraBody = {
          '@context': '/api/contexts/Highlight',
          '@id': '/api/highlights',
          '@type': 'hydra:Collection',
          'hydra:totalItems': fixture.statuses.length,
          'hydra:member': fixture.statuses.map((s) => ({
            '@id': `/api/highlights/${s.publication_id}`,
            publicationId: s.publication_id,
            screenName: s.screen_name,
            avatarUrl: s.avatar_url,
            text: list ? `[liste ${list}] ${s.text}` : s.text,
            reposts: s.reposts,
            likes: s.likes,
            replies: s.replies,
            date: s.date,
            url: s.url,
            ...(s.link_url ? { linkUrl: s.link_url, linkTitle: s.link_title } : {}),
            ...(s.illustrations ? { illustrations: s.illustrations } : {}),
          })),
        };
        res.writeHead(200, { 'content-type': 'application/ld+json' });
        res.end(JSON.stringify(hydraBody));
        return;
      }

      // Anything else: 404
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: `Mock upstream: no handler for ${req.method} ${url.pathname}` }));
    });

    server.on('error', reject);
    server.listen(UPSTREAM_PORT, () => resolve(server));
  });
}

export function stopMockUpstream(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  });
}
