import { addressToRead } from '~/utils/kept-review';

// A page read back with no network opens on the list it was kept with, when
// the one in the address was never fetched.
export default defineNuxtRouteMiddleware(async (to) => {
  const app = useNuxtApp();
  if (import.meta.server || !app.isHydrating) return;

  const query = await addressToRead({
    path: to.path,
    query: to.query,
    offline: !navigator.onLine,
    carried: Object.keys(app.payload.data),
    read: (liste, annee) =>
      $fetch('/api/revue-de-l-annee/deux-presses', { query: { ouverture: 1, liste, annee } }).then(
        () => true,
        () => false,
      ),
  });
  if (query === undefined) return;

  return navigateTo({ path: to.path, query: { ...to.query, ...query, liste: undefined } }, { replace: true });
});
