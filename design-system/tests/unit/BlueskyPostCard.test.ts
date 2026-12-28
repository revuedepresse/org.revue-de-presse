import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '../..');

describe('BlueskyPostCard — the avatar must not compete with first paint', () => {
  const source = readFileSync(
    join(root, 'src/components/BlueskyPostCard.vue'),
    'utf8',
  );

  it('defers the avatar until it is needed', () => {
    expect(source).toMatch(/loading="lazy"/);
  });

  it('decodes the avatar off the main thread', () => {
    expect(source).toMatch(/decoding="async"/);
  });

  it('reserves the avatar box so nothing shifts when it lands', () => {
    expect(source).toMatch(/width="48"/);
    expect(source).toMatch(/height="48"/);
  });
});

// The text belongs to its author, and the spacing is part of it. The card
// splits that text into runs so mentions and links can become anchors, which
// means the space separating a word from the mention after it falls at the
// end of a run rather than in the middle of one. It has to survive that.
describe('BlueskyPostCard — reproduced text keeps the spacing its author wrote', () => {
  const componentPath = join(root, 'src/components/BlueskyPostCard.vue');

  async function renderBody(body: string): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    const post = {
      id: 'a-post',
      authorName: 'Disclose',
      authorHandle: 'disclose.ngo',
      body,
      publishedAt: new Date('2026-12-24T12:38:00Z'),
      metrics: { replies: 0, reposts: 0, likes: 0 },
    };
    const html = await renderToString(
      createSSRApp({ render: () => h(component, { post }) }),
    );
    return html.replace(/<!--.*?-->/g, '').replace(/<[^>]*>/g, '');
  }

  it('keeps the space between a word and the mention that follows it', async () => {
    const text = await renderBody(
      'En 2023, notre rédactrice en chef @arianelavrilleux.com a été placée en garde à vue.',
    );
    expect(text).toContain('en chef @arianelavrilleux.com');
  });

  it('keeps the space between a word and the link that follows it', async () => {
    const text = await renderBody('Notre enquête https://example.org/papers est en ligne.');
    expect(text).toContain('enquête ');
  });

  it('still drops spaces left dangling at the end of a line', async () => {
    const text = await renderBody('Première ligne   \nseconde ligne');
    expect(text).not.toContain('ligne   \n');
  });
});

describe('BlueskyPostCard — the author link names the handle a reader of the page can read back', () => {
  const componentPath = join(root, 'src/components/BlueskyPostCard.vue');

  async function renderCard(authorHandle: string): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;

    return renderToString(
      createSSRApp({
        render: () =>
          h(component, {
            post: {
              id: 'a-post',
              authorName: 'Le Monde',
              authorHandle,
              body: 'Un titre.',
              publishedAt: new Date('2026-12-24T12:38:00Z'),
              metrics: { replies: 0, reposts: 0, likes: 0 },
            },
          }),
      }),
    );
  }

  it('spells the profile address the publisher parses', async () => {
    const html = await renderCard('lemonde.fr');

    expect(html).toMatch(
      /class="rdp-bsky-post__author"[^>]*href="https:\/\/bsky\.app\/profile\/lemonde\.fr"/,
    );
  });

  it('carries the handle itself, not the prefixed form shown beside it', async () => {
    const html = await renderCard('artefr.bsky.social');

    expect(html).toContain('href="https://bsky.app/profile/artefr.bsky.social"');
    expect(html).not.toContain('href="https://bsky.app/profile/@artefr.bsky.social"');
  });
});
