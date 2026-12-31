import type { ReviewAddress } from '~/utils/review-path';
import { reviewAddressPath } from '~/utils/review-path';
import { queryBesideReview, reviewAddressAt } from '~/utils/review-addresses';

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

  return { address, pathWith, go };
};
