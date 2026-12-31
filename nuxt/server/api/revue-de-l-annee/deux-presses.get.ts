// Serves the year read by two presses that share no outlet: the established
// titles against the independent and cooperative ones, week by week.

import { readTwoPresses } from '../../utils/year-review-bundle';
import { publisherListFromQuery } from '../../../utils/publisher-lists';
import { openingPeriods, quotedPeriods } from '../../../utils/two-presses-artifact';
import { periodFromQuery } from '../../../utils/timeline-address';
import { holdForTheBuild } from '../../utils/review-hold';

export default defineEventHandler(async (event) => {
  const list = publisherListFromQuery(getQuery(event).liste);
  const presses = await readTwoPresses(list);
  if (!presses) {
    throw createError({ statusCode: 404, statusMessage: 'Two presses missing' });
  }

  holdForTheBuild(event);

  // An opening is what the page is served with: every period's figures, and
  // the quotes of the reading on screen only.
  const query = getQuery(event);
  const opening = query.ouverture !== undefined;
  const asked = Number(query.annee);
  const year = Number.isInteger(asked) ? asked : undefined;

  return opening ? quotedPeriods(presses, openingPeriods(presses, year, periodFromQuery(query.semaine))) : presses;
});
