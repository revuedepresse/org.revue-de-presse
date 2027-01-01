// Opens the main pages once, so that the edge holds them before a reader asks.

export const PAGES = [
  '/fr-FR',
  '/en-US',
  '/fr-FR/revue-de-l-annee-2026',
  '/en-US/year-in-review-2026',
];

// The edge keeps one copy for each of these: see Netlify-Vary in
// server/plugins/page-hold.ts.
export const LAYOUTS = [{}, { 'sec-ch-ua-mobile': '?0' }, { 'sec-ch-ua-mobile': '?1' }];

const AGENT = 'revue-de-presse.org page opener (+https://revue-de-presse.org)';
const LONGEST_MS = 20_000;

/** Opens every page for every layout, and says how each answered. Never throws. */
export const openPages = async (origin, fetching = fetch) => {
  const opened = [];

  for (const page of PAGES) {
    const answers = await Promise.all(
      LAYOUTS.map(async (layout) => {
        const started = Date.now();
        try {
          const answer = await fetching(new URL(page, origin), {
            headers: { 'user-agent': AGENT, accept: 'text/html', ...layout },
            signal: AbortSignal.timeout(LONGEST_MS),
          });
          await answer.arrayBuffer();

          return { page, status: answer.status, ms: Date.now() - started };
        } catch (failed) {
          return { page, status: 0, ms: Date.now() - started, failed: String(failed) };
        }
      }),
    );
    opened.push(...answers);
  }

  return opened;
};

export const report = (opened) =>
  opened.map(({ page, status, ms, failed }) => `${status} ${ms} ms ${page}${failed ? ` ${failed}` : ''}`).join('\n');
