// Keeps the answer to the request made last, whichever one the network
// finishes first, and ends the wait with that one.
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
