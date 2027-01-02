import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build, type Plugin } from 'esbuild';
import { compileScript, parse } from 'vue/compiler-sfc';

const HERE = fileURLToPath(new URL('.', import.meta.url));
export const DESIGN = fileURLToPath(new URL('../../../../design-system/src/', import.meta.url));

/** What the site's card reads of a post. Its own type needs the site's tools. */
export type SitePost = {
  id: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  body: string;
  publishedAt: Date;
  metrics: { replies: number; reposts: number; likes: number };
  illustrations?: { src: string; full: string; alt: string; width?: number; height?: number }[];
  linkUrl?: string;
  linkTitle?: string;
  publicationUrl: string;
};
export type Locale = 'fr-FR' | 'en-US';
export type DrawList = (posts: readonly SitePost[], locale: Locale) => Promise<string>;

const siteComponents: Plugin = {
  name: 'site-components',
  setup(bundler) {
    // One copy of Vue, ours: the design system's packages may not be installed.
    bundler.onResolve({ filter: /^vue(\/|$)/ }, ({ path, kind, pluginData }) =>
      pluginData === 'asked' ? undefined : bundler.resolve(path, { kind, resolveDir: HERE, pluginData: 'asked' }));
    bundler.onLoad({ filter: /\.vue$/ }, async ({ path }) => {
      const { descriptor, errors } = parse(await readFile(path, 'utf8'), { filename: path });
      if (errors.length > 0) throw errors[0];

      return {
        contents: compileScript(descriptor, {
          id: path, inlineTemplate: true, templateOptions: { id: path, filename: path, ssr: true, ssrCssVars: [] },
        }).content,
        loader: 'ts',
      };
    });
  },
};

const LIST = `
  import { createSSRApp, h } from 'vue';
  import { renderToString } from 'vue/server-renderer';
  import Card from '${DESIGN}components/BlueskyPostCard.vue';

  export const draw = (posts, locale) => renderToString(createSSRApp({
    render: () => h('ol', { class: 'rdp-app__post-list' }, posts.map((post) =>
      h('li', { class: 'rdp-app__post-item', key: post.id }, h(Card, { post, locale, leading: true })))),
  }));
`;

/** The site's own list of posts, from the site's own component. */
export async function siteList(): Promise<DrawList> {
  const { outputFiles } = await build({
    stdin: { contents: LIST, resolveDir: HERE, loader: 'js' },
    bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent',
    define: {
      'process.env.NODE_ENV': '"production"',
      __VUE_OPTIONS_API__: 'true', __VUE_PROD_DEVTOOLS__: 'false', __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
    },
    banner: { js: `import { createRequire } from 'node:module'; const require = createRequire(${JSON.stringify(import.meta.url)});` },
    plugins: [siteComponents],
  });
  const { draw }: { draw: DrawList } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);

  return draw;
}

const styleAt = (path: string): Promise<string> => readFile(`${DESIGN}${path}`, 'utf8');

/** The site's styles and icons, as the site loads them. */
export async function siteLooks(): Promise<{ style: string; icons: string }> {
  const [tokens, components, icons] = await Promise.all(['tokens/tokens.css', 'styles/components.css', 'icons/sprite.svg'].map(styleAt));

  return { style: `${tokens}\n${components}`, icons };
}
