import type { PublisherListId } from '../../../utils/publisher-lists';
import type { WeekReview } from '../../../utils/week-review-artifact';

// What the page shows under "Thèmes dominants".
export const DOMINANT_TOPICS = 5;

// The stored artifact carries three lists and every theme of every week: 1.5 MiB,
// all of it inlined into the rendered page. A page renders one list and five
// themes, so the route serves that.
//
// The themes past the fifth are kept as a bare score rather than dropped: the
// figure compares each theme against the other year's score for the same theme,
// and that match often sits outside the other year's own top five. Dropping
// them would report a theme as absent from a year that merely ranked it sixth.
export const trimmedForList = (review: WeekReview, list: PublisherListId): WeekReview => {
  const chosen = review.lists.find((entry) => entry.list === list) ?? review.lists[0];
  if (!chosen) return review;

  return {
    years: review.years,
    lists: [
      {
        ...chosen,
        weeks: chosen.weeks.map((pair) => ({
          ...pair,
          years: pair.years.map((year) =>
            year
              ? {
                  ...year,
                  topics: year.topics.map((topic, index) =>
                    index < DOMINANT_TOPICS
                      ? topic
                      : { topic: topic.topic, posts: 0, engagement: topic.engagement, handles: [] },
                  ),
                }
              : year,
          ) as typeof pair.years,
        })),
      },
    ],
  };
};
