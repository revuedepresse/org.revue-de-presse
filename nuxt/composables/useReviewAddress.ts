import type { ReviewAddress } from '~/utils/review-path';
import { reviewAddressPath } from '~/utils/review-path';
import { queryBesideReview, reviewAddressAt } from '~/utils/review-addresses';

/** How the map was last drawn, kept while the reader is on another tab. */
export const useMapDrawing = () => {
  const { address } = useReviewAddress();
  const drawing = ref<Pick<ReviewAddress, 'arrangement' | 'holding'>>({});

  watch(
    address,
    (now) => {
      if (now?.tab !== 'carte') return;
      drawing.value = { arrangement: now.arrangement, holding: now.holding };
    },
    { immediate: true },
  );

  return drawing;
};

/** The view of the review the reader is on, and the way to another. */
export const useReviewAddress = () => {
  const route = useRoute();
  const router = useRouter();

  const address = computed(() => reviewAddressAt(route.path, route.query));

  const pathWith = (change: Partial<ReviewAddress>): string | undefined =>
    address.value === undefined ? undefined : reviewAddressPath({ ...address.value, ...change });

  const go = (change: Partial<ReviewAddress>, { replace = false } = {}): void => {
    const path = pathWith(change);
    if (path === undefined || path === route.path) return;

    const to = { path, query: queryBesideReview(route.query) };
    if (replace) router.replace(to);
    else router.push(to);
  };

  /** Clears a retired query from the bar, once the view it named is on screen. */
  const tidy = (): void => {
    const path = pathWith({});
    const query = queryBesideReview(route.query);
    if (path === undefined || Object.keys(query).length === Object.keys(route.query).length) return;

    router.replace({ path, query, hash: route.hash });
  };

  return { address, pathWith, go, tidy };
};
