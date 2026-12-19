// Reads a year-review bundle from the built public assets.
//
// Through Nitro's server storage, deliberately, and not with node:fs against a
// path built from process.cwd(): the deployed function has no public/
// directory beside it, so a filesystem read works under `pnpm dev` and returns
// ENOENT in production — a failure that only ever shows up after a deploy.
//
// Undefined and "unreadable" are deliberately the same answer here, because
// the caller's response to both is the same 404: the file is part of the build
// and a corrupt one is a build problem, not a request problem.

import type { YearReviewVariant } from '../../utils/addresses';
import type { YearReviewBundle } from '../../utils/year-review-bundle';

export const yearReviewAssetKey = (variant: YearReviewVariant): string =>
  `revue-de-l-annee/${variant.year}-${variant.list}.json`;

export const readYearReviewBundle = async (
  variant: YearReviewVariant,
): Promise<YearReviewBundle | undefined> => {
  try {
    const asset = await useStorage('assets:public').getItem(yearReviewAssetKey(variant));
    if (asset === null || asset === undefined) return undefined;
    // A built asset can arrive as a string or as already-parsed JSON,
    // depending on the storage driver; accept both.
    if (typeof asset === 'string') return JSON.parse(asset) as YearReviewBundle;
    return asset as YearReviewBundle;
  } catch {
    return undefined;
  }
};
