// Icon names match the symbols emitted by scripts/build-sprite.mjs from
// the legacy `org.revue-de-presse/assets/icons/` set.
export type IconName =
  | 'funding'
  | 'github'
  | 'heart'
  | 'introducing'
  | 'like-clicked'
  | 'like-intent'
  | 'like-metric'
  | 'next-day'
  | 'next-item'
  | 'pick-day'
  | 'pick-item'
  | 'pick-list'
  | 'previous-day'
  | 'previous-item'
  | 'reply'
  | 'retweet'
  | 'share'
  | 'sharing'
  | 'warning';

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'scrollTop'
  | 'calendarNav'
  | 'form'
  | 'avatar'
  | 'quit';

export type ErrorMessage = {
  key: string;
  vars?: Record<string, string | number>;
};

export type Direction = 'up' | 'down' | 'left' | 'right';

// Which granularity the calendar is showing: days, months or years.
export type ViewMode = 'day' | 'month' | 'year';

// A published post, as the card draws it. Declared here rather than in the
// component so the utilities and the tests that handle one can be typechecked
// without a loader for single-file components.
export type BlueskyPost = {
  id: string;
  authorName: string;
  authorHandle: string;
  authorAvatarUrl?: string;
  body: string;
  publishedAt: Date;
  metrics: {
    replies: number;
    reposts: number;
    likes: number;
  };
  hasMedia?: boolean;
  // The pictures the post carries. Each states its own proportions, so the
  // card reserves the room before the picture arrives.
  // A picture the post shows. `kind` tells the card whether it is the
  // post's own, shown at its own shape, or the one a link card previews,
  // shown in the card's. The proportions are optional because the source
  // does not always state them: stated, the card reserves exactly the room
  // the picture needs; unstated, it reserves a box of its own and fits the
  // picture inside, which is its geometry rather than a guess at the
  // picture's.
  illustrations?: {
    src: string;
    full: string;
    alt: string;
    kind?: 'picture' | 'link';
    // A few hundred bytes of the picture, blurred, carried inline so the
    // box shows its colours while the picture itself is still arriving.
    blur?: string;
    width?: number;
    height?: number;
    // Smaller copies, for a browser to choose from.
    srcset?: string;
  }[];
  // True when the source states the day a post was written and not the hour:
  // the card then says the day alone rather than an hour it does not know.
  dayOnly?: boolean;
  publicationUrl?: string;
  // The article the post attaches as a link card — Bluesky's
  // `app.bsky.embed.external`. Most posts name no address in their text and
  // carry it here instead, so without these the card leads nowhere.
  linkUrl?: string;
  linkTitle?: string;
  // The language of the post text, when the source states one, as a BCP 47
  // tag. Left undefined the body declares nothing and inherits the page's
  // French: a lang="" is invalid, and defaulting to "fr" would assert a
  // language the source never claimed.
  lang?: string;
};
