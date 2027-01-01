const BUILD = new URL(self.location.href).searchParams.get('build') ?? 'unstamped';

// Cache-first is only safe for versioned addresses. A commit-stamped build
// serves content-hashed assets from per-build stores, so a kept answer is
// always current; anything else — a dev server ('unstamped'), a local build
// ('unknown') — reuses addresses whose content changes under them, and
// keeping those would serve old code until the caches are cleared by hand.
// The pattern mirrors COMMIT_PATTERN in utils/build-info.ts.
const VERSIONED = /^[0-9a-f]{7,40}$/.test(BUILD);

const PAGES = `rdp-pages-${BUILD}`;
const ASSETS = `rdp-assets-${BUILD}`;
const AVATARS = `rdp-avatars-${BUILD}`;
const SHELL = `rdp-shell-${BUILD}`;

const FALLBACK = '/offline';
const KEPT = [
  FALLBACK,
  '/manifest.webmanifest',
  '/revue-de-presse_512x512_006663.png',
  '/logo-revue-de-presse.svg',
];
const TIMEOUT = 5000;

// The addresses a reader can navigate to, as patterns over the path: an
// edition home, a dated page, the year review, the live reading, the
// sources and the static pages, each with the variants the site publishes.
// The French edition also answers unprefixed, by alias, so its prefix is
// optional here. A navigation to anything else — a typo, a probe, the
// operator console — is served from the network and never kept.
const KNOWN_NAVIGATION = [
  /^\/(?:(?:fr-FR|en-US)\/?)?$/,
  /^\/(?:fr-FR\/|en-US\/)?\d{4}-\d{2}-\d{2}\/(?:actualites-du-|news-of-)[^/]+(?:\/[^/]+)*$/,
  /^\/(?:fr-FR\/|en-US\/)?(?:revue-de-l-annee-|year-in-review-)\d{4}(?:\/[^/]+)?(?:\.md)?$/,
  /^\/(?:fr-FR\/|en-US\/)?(?:revue-de-l-annee-|year-in-review-)\d{4}(?:\/[^/]+)?\/(?:chronologie|carte|sujets|timeline|map|topics)(?:\/(?:par-famille|par-volume|par-actionnaire|by-family|by-volume))?(?:\/sans-actionnaires)?(?:\/(?:semaine\/\d{4}-\d{2}-\d{2}|week\/\d{4}-\d{2}-\d{2}|(?:mois|month)(?:\/\d{4}-\d{2})?))?(?:\/(?:mot-clef|media|actionnaire|keyword|outlet|shareholder)\/[^/]+)?$/,
  /^\/(?:fr-FR\/)?en-direct(?:\/[^/]+)?$/,
  /^\/en-US\/live\/?$/,
  /^\/(?:fr-FR\/|en-US\/)?sources(?:\/[^/]+)?$/,
  /^\/(?:fr-FR\/|en-US\/)?(?:accessibilite|accessibility|conditions-utilisation|terms-of-use|mentions-legales|legal-notice|nous-contacter|contact-us|nous-soutenir|support-us|plan-du-site|sitemap|lettre-quotidienne|lettre-quotidienne-coop-medias|daily-newsletter)\/?$/,
];

// The query parameters a page reads to decide what it shows. Anything else
// — a tracker, a probe — is stripped from the key a navigation is kept
// under, so many addresses that show one page do not fill the store many
// times over.
const KNOWN_QUERY = [
  'liste',
  'classement',
  'onglet',
  'par',
  'semaine',
  'sujet',
  'presse',
  'detenteur',
];
const MOST_KEPT = { [PAGES]: 120, [ASSETS]: 400, [AVATARS]: 150 };
const AVATAR_PREFIX = 'https://cdn.bsky.app/img/';

function planFor(url, origin, navigating) {
  if (url.startsWith(AVATAR_PREFIX)) return { strategy: 'cache-first', store: AVATARS };
  if (!url.startsWith(origin + '/')) return { strategy: 'pass', store: '' };

  const path = pathOf(url, origin);

  if (path === '/.netlify/images') return { strategy: 'cache-first', store: AVATARS };
  if (KEPT.includes(path)) return { strategy: 'cache-first', store: SHELL };
  if (path.startsWith('/_nuxt/'))
    return VERSIONED ? { strategy: 'cache-first', store: ASSETS } : { strategy: 'pass', store: '' };
  if (path.startsWith('/api/')) return { strategy: 'network-first', store: PAGES };
  if (navigating) {
    // Only an address the site publishes is kept. Anything else is still
    // served, and still offered the offline page when the network fails,
    // but nothing of it is stored.
    return navigationKey(url, origin) === undefined
      ? { strategy: 'network-first', store: '' }
      : { strategy: 'network-first', store: PAGES };
  }

  return { strategy: 'pass', store: '' };
}

function staleStores(names) {
  const current = [PAGES, ASSETS, AVATARS, SHELL];

  return names.filter((name) => name.startsWith('rdp-') && !current.includes(name));
}

// The key a navigation is kept under: its path, plus only the query
// parameters the page reads, in a fixed order. Undefined when the path is
// not one the site publishes.
function navigationKey(url, origin) {
  const path = pathOf(url, origin);
  if (!KNOWN_NAVIGATION.some((pattern) => pattern.test(path))) return undefined;

  const kept = [...new URL(url).searchParams.entries()]
    .filter(([name]) => KNOWN_QUERY.includes(name))
    .sort((a, b) => (a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1));
  const query = kept
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    .join('&');

  return query === '' ? origin + path : `${origin}${path}?${query}`;
}

// A page of the same review as this address: every view of one is drawn from
// the same figures, so whichever was kept can show the view asked for.
async function anyViewOf(url, origin) {
  const review = /^\/(?:fr-FR\/|en-US\/)?(?:revue-de-l-annee-|year-in-review-)\d{4}(?=\/|$)/;
  const asked = review.exec(pathOf(url, origin))?.[0];
  if (asked === undefined) return undefined;

  const open = await caches.open(PAGES);
  const kept = (await open.keys()).filter(
    ({ url: held }) =>
      review.exec(pathOf(held, origin))?.[0] === asked && !pathOf(held, origin).endsWith('.md'),
  );
  const last = kept[kept.length - 1];

  return last === undefined ? undefined : open.match(last);
}

function pathOf(url, origin) {
  const after = url.slice(origin.length);
  const cut = after.indexOf('?');

  return cut === -1 ? after : after.slice(0, cut);
}

async function keep(store, address) {
  const answer = await fetch(address, { redirect: 'follow' });

  if (!answer.ok) throw new Error(address);

  await store.put(
    address,
    new Response(await answer.blob(), {
      status: 200,
      statusText: 'OK',
      headers: answer.headers,
    }),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL).then((store) => Promise.all(KEPT.map((address) => keep(store, address)))),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'take-over') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(staleStores(names).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const navigating = request.mode === 'navigate';
  const plan = planFor(request.url, self.location.origin, navigating);
  if (plan.strategy === 'pass') return;

  event.respondWith(
    plan.strategy === 'cache-first'
      ? fromStore(request, plan.store)
      : fromNetwork(request, plan.store, navigating),
  );
});

// A store lists what it holds oldest first, and what is put again goes last.
async function put(store, request, answer) {
  const open = await caches.open(store);
  await open.put(request, answer);

  const most = MOST_KEPT[store];
  if (most === undefined) return;

  const kept = await open.keys();
  await Promise.all(kept.slice(0, Math.max(0, kept.length - most)).map((old) => open.delete(old)));
}

async function fromStore(request, store) {
  const kept = await caches.match(request);
  if (kept !== undefined) return kept;

  const answer = await fetch(request);
  if (answer.ok || answer.type === 'opaque') {
    await put(store, request, answer.clone());
  }

  return answer;
}

async function keepIfOk(request, answer, store, key = request) {
  if (answer.ok && store !== '') {
    await put(store, key, answer.clone());
  }

  return answer;
}

async function fromNetwork(request, store, navigating) {
  // Started once and never abandoned: the timeout decides how long to wait
  // before offering something kept, not whether the request is allowed to
  // finish.
  const live = fetch(request);
  live.catch(() => {});

  // A navigation is kept under the key that names the page it shows, not
  // under every address that reaches it; the network still gets the address
  // exactly as asked.
  const key =
    navigating && store === PAGES
      ? (navigationKey(request.url, self.location.origin) ?? request)
      : request;

  try {
    return await keepIfOk(request, await withTimeout(live, TIMEOUT), store, key);
  } catch (failure) {
    const kept = await caches.match(key);
    if (kept !== undefined) return kept;

    if (failure && failure.slow === true) {
      try {
        return await keepIfOk(request, await live, store, key);
      } catch (lost) {
        void lost;
      }
    }

    if (navigating) {
      const same = await caches.match(key, { ignoreSearch: true });
      if (same !== undefined) return same;

      const view = await anyViewOf(request.url, self.location.origin);
      if (view !== undefined) return view;

      const page = await caches.match(FALLBACK);
      if (page !== undefined) return page;
    }

    return Response.error();
  }
}

function withTimeout(answer, ms) {
  return Promise.race([
    answer,
    new Promise((resolve, reject) =>
      setTimeout(() => {
        const slow = new Error('slow');
        slow.slow = true;
        reject(slow);
      }, ms),
    ),
  ]);
}
