import { addressToRead } from '~/utils/kept-review';
import { queryBesideReview } from '~/utils/review-addresses';

// With no network, any view of a review is read from whichever page of it was
// kept. That page was rendered at its own path, and opens there unless it is
// sent on to the view the reader asked for.
export default defineNuxtRouteMiddleware(async (to) => {
  const app = useNuxtApp();
  if (import.meta.server || !app.isHydrating) return;

  const path = await addressToRead({
    path: window.location.pathname,
    query: Object.fromEntries(new URLSearchParams(window.location.search)),
    shown: to.path,
    offline: !navigator.onLine,
    carried: Object.keys(app.payload.data),
    read: (liste, annee) =>
      $fetch('/api/revue-de-l-annee/deux-presses', { query: { ouverture: 1, liste, annee } }).then(
        () => true,
        () => false,
      ),
  });
  if (path === undefined) return;

  return navigateTo({ path, query: queryBesideReview(to.query) }, { replace: true });
});
