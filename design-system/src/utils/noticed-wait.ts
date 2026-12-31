import { onBeforeUnmount, ref, watch, type Ref } from 'vue';

/** How long a wait must run before a reader would read anything said about it. */
export const NOTICED = 300;

/**
 * Whether a wait has run long enough to be worth saying. False until `asked`
 * has been true for `after` milliseconds, and false again the moment it is
 * not: a strip that appears and goes inside a tenth of a second is the
 * flicker, not the news.
 */
export const noticedWait = (asked: () => boolean | undefined, after = NOTICED): Ref<boolean> => {
  const waiting = ref(false);
  let counting: ReturnType<typeof setTimeout> | undefined;

  const stopCounting = (): void => {
    if (counting === undefined) return;
    clearTimeout(counting);
    counting = undefined;
  };

  watch(
    asked,
    (now) => {
      stopCounting();
      if (now !== true) {
        waiting.value = false;
        return;
      }
      counting = setTimeout(() => {
        waiting.value = true;
        counting = undefined;
      }, after);
    },
    { immediate: true },
  );

  onBeforeUnmount(stopCounting);

  return waiting;
};
