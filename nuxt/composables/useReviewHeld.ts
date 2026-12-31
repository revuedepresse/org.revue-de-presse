import type { ShallowRef } from 'vue';
import type { HeldMap } from '~/utils/review-addresses';

const perApp = new WeakMap<object, ShallowRef<HeldMap | undefined>>();

/**
 * The map the page has read, for the head the layout writes. One per request,
 * and never part of the payload: the map is there already.
 */
export const useReviewHeld = (): ShallowRef<HeldMap | undefined> => {
  const app = useNuxtApp();
  const held = perApp.get(app) ?? shallowRef<HeldMap | undefined>(undefined);
  perApp.set(app, held);

  return held;
};
