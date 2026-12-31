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
  if (navigating) return { strategy: 'network-first', store: PAGES };

  return { strategy: 'pass', store: '' };
}

function staleStores(names) {
  const current = [PAGES, ASSETS, AVATARS, SHELL];

  return names.filter((name) => name.startsWith('rdp-') && !current.includes(name));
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

async function keepIfOk(request, answer, store) {
  if (answer.ok) {
    await put(store, request, answer.clone());
  }

  return answer;
}

async function fromNetwork(request, store, navigating) {
  // Started once and never abandoned: the timeout decides how long to wait
  // before offering something kept, not whether the request is allowed to
  // finish.
  const live = fetch(request);
  live.catch(() => {});

  try {
    return await keepIfOk(request, await withTimeout(live, TIMEOUT), store);
  } catch (failure) {
    const kept = await caches.match(request);
    if (kept !== undefined) return kept;

    if (failure && failure.slow === true) {
      try {
        return await keepIfOk(request, await live, store);
      } catch (lost) {
        void lost;
      }
    }

    if (navigating) {
      const same = await caches.match(request, { ignoreSearch: true });
      if (same !== undefined) return same;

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
