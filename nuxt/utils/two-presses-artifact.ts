import type { PublisherListId } from './publisher-lists';
import { twoPressesOf, type PressDay, type PressPeriod } from './two-presses';

// The two lists share no outlet: one is the established press, the other the
// independent and cooperative press. That is the comparison this artifact is
// for, so the lists are named here rather than guessed at by the page.
export const ESTABLISHED: PublisherListId = 'fr';
export const COOPERATIVE: PublisherListId = 'coop-medias';

export type TwoPressesArtifact = {
  // Every week the collection covers, oldest first.
  span: { from: string; to: string };
  presses: { list: PublisherListId; label: string }[];
  weeks: PressPeriod[];
  months: PressPeriod[];
};

export type TwoPressesArtifactInput = {
  established: PressDay[];
  cooperative: PressDay[];
};

export const buildTwoPresses = (input: TwoPressesArtifactInput): TwoPressesArtifact => {
  const weeks = twoPressesOf(input, 'week');
  const months = twoPressesOf(input, 'month');

  return {
    span: {
      from: weeks[0]?.start ?? '',
      to: weeks[weeks.length - 1]?.start ?? '',
    },
    presses: [
      { list: ESTABLISHED, label: 'Presse établie' },
      { list: COOPERATIVE, label: 'Presse indépendante' },
    ],
    // The echo — the same ISO week a year earlier — is not stored: it is one
    // of these weeks, and the view model finds it by (year - 1, week). Storing
    // it would write 43 of the 95 weeks twice.
    weeks,
    months,
  };
};
