import { cumulativeWalk } from '~/utils/year-focus';

// How long each step holds the screen while the years are cumulated: long
// enough to read the shape of a year before the next is laid on it.
const BEAT = 1800;

// The timer lives in the module rather than in a component, because the map
// and the table are two components reading one choice: whichever of them
// starts the walk, there is only ever one of it.
let walking: ReturnType<typeof setInterval> | undefined;

export const useYearFocus = (years: () => number[]) => {
  const only = useState<number | undefined>('year-review-year', () => undefined);
  const playing = useState<boolean>('year-review-cumulating', () => false);

  const stop = (): void => {
    if (walking !== undefined) clearInterval(walking);
    walking = undefined;
    playing.value = false;
  };

  const choose = (year: number | undefined): void => {
    stop();
    only.value = year;
  };

  // Each press walks the years from the first to all of them together, and
  // stops there: the total is where the review is read from, so it is where
  // the walk leaves the reader.
  const play = (): void => {
    if (playing.value) {
      stop();
      return;
    }
    const steps = cumulativeWalk(years());
    const first = steps[0];
    if (!first) return;

    playing.value = true;
    only.value = first.only;
    if (first.last) {
      stop();
      return;
    }

    let at = 0;
    walking = setInterval(() => {
      at += 1;
      const step = steps[at];
      if (!step) {
        stop();
        return;
      }
      only.value = step.only;
      if (step.last) stop();
    }, BEAT);
  };

  onScopeDispose(() => {
    // A reader who leaves the page leaves no timer behind.
    if (walking !== undefined) stop();
  });

  return { only, playing, choose, play };
};
