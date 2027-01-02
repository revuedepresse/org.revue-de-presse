// Opens the main pages, so that the edge holds them before a reader asks, and
// asks for each again until the copy every reader shares is there.

export const PAGES = [
  '/fr-FR',
  '/en-US',
  '/fr-FR/revue-de-l-annee-2026',
  '/en-US/year-in-review-2026',
];

// The edge keeps one copy for each of these: see Netlify-Vary in
// server/plugins/page-hold.ts.
export const LAYOUTS = [{}, { 'sec-ch-ua-mobile': '?0' }, { 'sec-ch-ua-mobile': '?1' }];

// How long to wait before asking again, each time. Over four seconds, a new
// connection is made, which most often reaches another part of the edge.
export const WAITS_MS = [5_000, 10_000, 20_000];

const AGENT = 'revue-de-presse.org page opener (+https://revue-de-presse.org)';
const LONGEST_MS = 20_000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Where an answer came from: `shared`, the copy all readers are served from;
 * `nearest`, one that only this part of the edge has, which says nothing of
 * the shared one; or `none`, made for this request.
 */
export const copyOf = (cacheStatus) => {
  if (/"Netlify Durable"; hit\b/.test(cacheStatus ?? '')) return 'shared';
  if (/"Netlify Edge"; hit\b/.test(cacheStatus ?? '')) return 'nearest';

  return 'none';
};

const ask = async (origin, { page, layout }, fetching) => {
  const started = Date.now();
  try {
    const answer = await fetching(new URL(page, origin), {
      headers: { 'user-agent': AGENT, accept: 'text/html', ...layout },
      signal: AbortSignal.timeout(LONGEST_MS),
    });
    await answer.arrayBuffer();

    return { page, layout, status: answer.status, ms: Date.now() - started, copy: copyOf(answer.headers.get('cache-status')) };
  } catch (failed) {
    return { page, layout, status: 0, ms: Date.now() - started, copy: 'none', failed: String(failed) };
  }
};

// One page at a time, its layouts together.
const askEach = async (origin, wanted, fetching) => {
  const answers = [];
  for (const page of PAGES) {
    const layouts = wanted.filter((one) => one.page === page);
    answers.push(...(await Promise.all(layouts.map((one) => ask(origin, one, fetching)))));
  }

  return answers;
};

/** Opens every page for every layout, and says how each answered. Never throws. */
export const openPages = (origin, fetching = fetch) =>
  askEach(origin, PAGES.flatMap((page) => LAYOUTS.map((layout) => ({ page, layout }))), fetching);

/**
 * Opens every page, then asks for each again until it is answered from the
 * shared copy, or there is no wait left. Asking makes the copy that is
 * missing. Gives the last answer for each. Never throws.
 */
export const keepPages = async (origin, { fetching = fetch, waiting = sleep, waits = WAITS_MS } = {}) => {
  const opened = await openPages(origin, fetching);
  const kept = [];

  let left = opened;
  for (const wait of waits) {
    if (left.length === 0) break;
    await waiting(wait);
    const answers = await askEach(origin, left, fetching);
    kept.push(...answers.filter(({ copy }) => copy === 'shared'));
    left = answers.filter(({ copy }) => copy !== 'shared');
  }

  return { opened, kept, left };
};

const line = ({ page, layout, status, ms, failed }) =>
  `${status} ${ms} ms ${page} (mobile: ${layout['sec-ch-ua-mobile'] ?? 'not said'})${failed ? ` ${failed}` : ''}`;

export const report = (opened) => opened.map(line).join('\n');

export const reportKept = ({ opened, kept, left }) =>
  [
    report(opened),
    `${kept.length} of ${opened.length} are kept for every reader.`,
    ...left.map((one) => `NOT KEPT, last answered from ${one.copy === 'none' ? 'no copy' : 'the nearest one'}: ${line(one)}`),
  ].join('\n');
