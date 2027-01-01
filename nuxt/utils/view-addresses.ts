// Which views own an address of their own, which carry the selected list, and
// which have a ranking at all.
//
// These three questions were answered inline in AppShell by comparing the
// current path against '/sources' and by listing two view keys. Both answers
// were right for the views that existed when they were written and wrong for
// the year review, in ways that sent the reader somewhere they did not ask
// for. They live here so each one can be asserted on its own.

import type { ViewKey } from '~/types/page-meta';

// Views whose address belongs to them rather than to a day, and which the
// selected list travels with.
export const LIST_AWARE_VIEWS: ViewKey[] = ['sources', 'year-review', 'archive'];

// The dated view is the only one whose address is a day, so it is the only one
// a list change recomputes a path for.
export const viewKeepsItsPath = (view: ViewKey): boolean =>
  LIST_AWARE_VIEWS.includes(view);

// The posts, their sources and the year review all follow the selected list.
// Arriving on the review from Coop-médias must not land on the French media
// review: same heading, different outlets.
export const viewFollowsList = (view: ViewKey): boolean =>
  view === 'main' || LIST_AWARE_VIEWS.includes(view);

// The year review is computed on the end-of-day ranking alone, so ?classement=
// names a dimension it does not have: the parameter is not emitted onto its
// addresses and the picker is not offered on it.
export const viewHasRanking = (view: ViewKey): boolean =>
  view !== 'year-review' && view !== 'archive';
