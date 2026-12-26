import { nextYear } from '~/utils/year-focus';

// How long each year holds the screen while the two are played: long enough
// to read the shape of a year, short enough that the two are one gesture.
const BEAT = 1800;

// The timer lives in the module rather than in a component, because the map
// and the table are two components reading one choice: whichever of them
// starts the loop, there is only ever one of it.
let beating: ReturnType<typeof setInterval> | undefined;

export const useYearFocus = (years: () => number[]) => {
  const only = useState<number | undefined>('year-review-year', () => undefined);
  const playing = useState<boolean>('year-review-playing', () => false);

  const stop = (): void => {
    if (beating !== undefined) clearInterval(beating);
    beating = undefined;
    playing.value = false;
  };

  const choose = (year: number | undefined): void => {
    stop();
    only.value = year;
  };

  const play = (): void => {
    if (playing.value) {
      stop();
      return;
    }
    playing.value = true;
    only.value = nextYear(undefined, years());
    beating = setInterval(() => {
      only.value = nextYear(only.value, years());
    }, BEAT);
  };

  onScopeDispose(() => {
    // A reader who leaves the page leaves no timer behind.
    if (beating !== undefined && playing.value) stop();
  });

  return { only, playing, choose, play };
};
