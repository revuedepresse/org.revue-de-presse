// Answers come back in whatever order the network hands them over. A reader
// who presses one keyword and then another must be left with the list they
// asked for last, whichever request the network finishes first, and the wait
// must end with that one rather than with whatever lands first.
export type LatestAsked = {
  // Note the request about to be made, and take the mark that names it.
  ask: () => number;
  // Whether that mark still names the request a reader is waiting on.
  isLatest: (mark: number) => boolean;
};

export const latestAsked = (): LatestAsked => {
  let latest = 0;
  return {
    ask: () => {
      latest += 1;
      return latest;
    },
    isLatest: (mark: number) => mark === latest,
  };
};
