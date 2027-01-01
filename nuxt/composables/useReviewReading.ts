import type { Ref } from 'vue';
import { yearReviewFromParam } from '~/utils/year-reviews';

/**
 * Tells server/plugins/page-hold.ts which year a review shows, and whether
 * everything it is made of was there. Each part speaks for its own, and one
 * that is missing speaks for the page.
 */
export function useReviewReading(part: Readonly<Ref<object | null | undefined>>): void {
  if (!import.meta.server) return;

  const event = useRequestEvent();
  const year = yearReviewFromParam(useRoute().params.year);
  if (event === undefined || year === undefined) return;

  useNuxtApp().hook('app:rendered', () => {
    const others = event.context.rdpReading?.complete ?? true;
    event.context.rdpReading = { day: `${year}-12-31`, complete: others && Boolean(part.value) };
  });
}
