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

// Two posts in three carry no address in their text: the publisher attaches
// the article as a link card instead, and Bluesky draws it under the body.
// Without it the card shows a paragraph and sends the reader nowhere.
describe('BlueskyPostCard — the article a post links only through its card', () => {
  const componentPath = join(root, 'src/components/BlueskyPostCard.vue');

  async function renderCard(extra: Record<string, unknown>): Promise<string> {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;

    return renderToString(
      createSSRApp({
        render: () =>
          h(component, {
            post: {
              id: 'a-post',
              authorName: 'Alternatives Economiques',
              authorHandle: 'alternatives-economiques.fr',
              body: 'L’enseigne Grand Frais affiche une croissance inédite.',
              publishedAt: new Date('2026-12-28T07:31:00Z'),
              metrics: { replies: 0, reposts: 21, likes: 28 },
              ...extra,
            },
          }),
      }),
    );
  }

  it('anchors the headline the card carries to the article', async () => {
    const html = await renderCard({
      linkUrl: 'https://www.altereco.media/izo',
      linkTitle: 'Magasins Grand Frais : les coûts cachés de la perfection en rayon',
    });

    expect(html).toContain('href="https://www.altereco.media/izo"');
    expect(html).toContain('Magasins Grand Frais');
  });

  it('names the site under the headline, so the destination is visible', async () => {
    const html = await renderCard({
      linkUrl: 'https://www.altereco.media/izo',
      linkTitle: 'Magasins Grand Frais : les coûts cachés de la perfection en rayon',
    });

    expect(html).toContain('altereco.media');
    expect(html).not.toContain('www.altereco.media<');
  });

  it('falls back to the address itself when the card has no headline', async () => {
    const html = await renderCard({ linkUrl: 'https://www.altereco.media/izo' });

    expect(html).toContain('href="https://www.altereco.media/izo"');
    expect(html).toContain('altereco.media/izo');
  });

  it('leaves no stray link on a post that carries no card', async () => {
    const html = await renderCard({});

    expect(html).not.toContain('rdp-bsky-post__card-link');
  });

  it('opens the article away from the page, as every other outward link does', async () => {
    const html = await renderCard({ linkUrl: 'https://www.altereco.media/izo' });

    expect(html).toMatch(/rdp-bsky-post__card-link[^>]*rel="noreferrer nofollow noopener"/);
  });
});

describe('BlueskyPostCard — a picture whose proportions nobody stated', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
  const componentPath = join(root, 'src/components/BlueskyPostCard.vue');

  const render = async (illustrations: unknown[]): Promise<string> => {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    const post = {
      id: 'a-post',
      authorName: 'Disclose',
      authorHandle: 'disclose.ngo',
      body: 'un texte',
      publishedAt: new Date('2026-12-24T12:38:00Z'),
      metrics: { replies: 0, reposts: 0, likes: 0 },
      illustrations,
    };
    return renderToString(createSSRApp({ render: () => h(component, { post }) }));
  };

  it('never writes an aspect-ratio out of values it does not have', async () => {
    const html = await render([{ src: 't.jpg', full: 'f.jpg', alt: '', kind: 'link' }]);

    expect(html).not.toContain('undefined');
    expect(html).not.toMatch(/aspect-ratio:\s*(undefined|NaN)/);
  });

  // The box is the card's, not a claim about the picture: a reserved box of
  // the wrong shape crops, while no box at all moves the page as it loads.
  it('marks it as unshaped, so the card gives it a box of its own', async () => {
    const html = await render([{ src: 't.jpg', full: 'f.jpg', alt: '', kind: 'link' }]);

    expect(html).toContain('rdp-bsky-post__illustration--unshaped');
  });

  // The room is still reserved, by the picture's own width and height rather
  // than by a shape written onto its box: a browser reserves the space from
  // those attributes before a byte of the picture arrives, and the box needs
  // no style attribute, which the page is not allowed to carry.
  it('still reserves the picture’s own room when the shape is known', async () => {
    const html = await render([
      { src: 't.jpg', full: 'f.jpg', alt: 'x', kind: 'picture', width: 1200, height: 800 },
    ]);

    expect(html).toMatch(/<img[^>]*width="1200"/);
    expect(html).toMatch(/<img[^>]*height="800"/);
    expect(html).not.toContain('rdp-bsky-post__illustration--unshaped');
    expect(html).not.toMatch(/<li[^>]*style=/);
  });
});

describe('BlueskyPostCard — the blurred stand-in a picture arrives over', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
  const componentPath = join(root, 'src/components/BlueskyPostCard.vue');
  const blur = 'data:image/webp;base64,UklGRg==';

  const render = async (illustrations: unknown[]): Promise<string> => {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    const post = {
      id: 'a-post',
      authorName: 'Disclose',
      authorHandle: 'disclose.ngo',
      body: 'un texte',
      publishedAt: new Date('2026-12-24T12:38:00Z'),
      metrics: { replies: 0, reposts: 0, likes: 0 },
      illustrations,
    };
    return renderToString(createSSRApp({ render: () => h(component, { post }) }));
  };

  it('holds the stand-in behind the picture, so the box is never bare', async () => {
    const html = await render([{ src: 't.jpg', full: 'f.jpg', alt: '', kind: 'link', blur }]);

    expect(html).toContain('UklGRg==');
    expect(html).toMatch(/background-image:\s*url\(/);
  });

  it('asks for no background at all when no stand-in was made', async () => {
    const html = await render([{ src: 't.jpg', full: 'f.jpg', alt: '', kind: 'link' }]);

    expect(html).not.toContain('background-image');
  });

  it('keeps the stand-in out of the picture the reader is given', async () => {
    const html = await render([
      { src: 't.jpg', full: 'f.jpg', alt: 'x', kind: 'picture', width: 1200, height: 800, blur },
    ]);

    expect(html).toMatch(/<img[^>]+src="t\.jpg"/);
    expect(html).not.toMatch(/<img[^>]+src="data:image\/webp/);
  });
});

describe('BlueskyPostCard — an avatar that no longer answers', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
  const componentPath = join(root, 'src/components/BlueskyPostCard.vue');

  const render = async (authorAvatarUrl?: string): Promise<string> => {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    const post = {
      id: 'a-post',
      authorName: 'Telerama',
      authorHandle: 'telerama.bsky.social',
      body: 'un texte',
      publishedAt: new Date('2026-01-27T08:03:00Z'),
      metrics: { replies: 0, reposts: 0, likes: 0 },
      authorAvatarUrl,
    };
    return renderToString(createSSRApp({ render: () => h(component, { post }) }));
  };

  // The site forbids inline event handlers, so the stand-in cannot ride in
  // the markup as an onerror attribute: the browser refuses it and the
  // broken-picture mark stays. It is bound instead, and the markup must
  // carry no such attribute for the page to load without a policy error.
  it('binds the stand-in rather than writing a handler the policy refuses', async () => {
    const html = await render('https://cdn.bsky.app/img/avatar/plain/did:plc:x/retired');

    expect(html).not.toContain('onerror=');
  });

  // An outlet with no picture at all keeps its initial, which says which
  // outlet it is; the drawn figure says only that a picture is missing, so
  // it stands in where one was expected and did not come.
  it('keeps the outlet’s initial where there is no picture to begin with', async () => {
    const html = await render(undefined);

    expect(html).toContain('post-face-initial');
    expect(html).toContain('>T<');
    expect(html).not.toContain('data:image/svg+xml');
  });
});

describe('BlueskyPostCard — the blurred stand-in a picture arrives over', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
  const componentPath = join(root, 'src/components/BlueskyPostCard.vue');
  const blur = 'data:image/webp;base64,UklGRg==';

  const render = async (illustrations: unknown[]): Promise<string> => {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    const post = {
      id: 'a-post',
      authorName: 'Disclose',
      authorHandle: 'disclose.ngo',
      body: 'un texte',
      publishedAt: new Date('2026-12-24T12:38:00Z'),
      metrics: { replies: 0, reposts: 0, likes: 0 },
      illustrations,
    };
    return renderToString(createSSRApp({ render: () => h(component, { post }) }));
  };

  it('holds the stand-in behind the picture, so the box is never bare', async () => {
    const html = await render([{ src: 't.jpg', full: 'f.jpg', alt: '', kind: 'link', blur }]);

    expect(html).toContain('UklGRg==');
    expect(html).toMatch(/background-image:\s*url\(/);
  });

  it('asks for no background at all when no stand-in was made', async () => {
    const html = await render([{ src: 't.jpg', full: 'f.jpg', alt: '', kind: 'link' }]);

    expect(html).not.toContain('background-image');
  });

  it('keeps the stand-in out of the picture the reader is given', async () => {
    const html = await render([
      { src: 't.jpg', full: 'f.jpg', alt: 'x', kind: 'picture', width: 1200, height: 800, blur },
    ]);

    expect(html).toMatch(/<img[^>]+src="t\.jpg"/);
    expect(html).not.toMatch(/<img[^>]+src="data:image\/webp/);
  });
});

describe('BlueskyPostCard — an avatar that no longer answers', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
  const componentPath = join(root, 'src/components/BlueskyPostCard.vue');

  const render = async (authorAvatarUrl?: string): Promise<string> => {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const component = (await import(/* @vite-ignore */ componentPath)).default;
    const post = {
      id: 'a-post',
      authorName: 'Telerama',
      authorHandle: 'telerama.bsky.social',
      body: 'un texte',
      publishedAt: new Date('2026-01-27T08:03:00Z'),
      metrics: { replies: 0, reposts: 0, likes: 0 },
      authorAvatarUrl,
    };
    return renderToString(createSSRApp({ render: () => h(component, { post }) }));
  };

  // The page is rendered on the server, so the browser meets the dead
  // address first and draws its broken-picture mark before any of our code
  // runs. The swap has to be in the markup it is given.
  it('carries the swap in the markup, not only in code that must hydrate', async () => {
    const html = await render('https://cdn.bsky.app/img/avatar/plain/did:plc:x/retired');

    expect(html).toContain('onerror=');
    expect(html).toContain('data:image/svg+xml');
  });

  // An outlet with no picture at all keeps its initial, which says which
  // outlet it is; the drawn figure says only that a picture is missing, so
  // it stands in where one was expected and did not come.
  it('keeps the outlet’s initial where there is no picture to begin with', async () => {
    const html = await render(undefined);

    expect(html).toContain('post-face-initial');
    expect(html).toContain('>T<');
    expect(html).not.toContain('data:image/svg+xml');
  });
});
