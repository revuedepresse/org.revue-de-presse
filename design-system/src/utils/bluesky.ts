// The site's tests hold these two to the shared addresses.
export const BLUESKY = 'https://bsky.app';
export const PICTURES = 'https://cdn.bsky.app';

export const blueskyProfile = (handle: string): string => `${BLUESKY}/profile/${handle}`;

/** The small copy of an account's picture, `<did>/<picture>`. */
export const avatarAt = (picture: string): string => `${PICTURES}/img/avatar_thumbnail/plain/${picture}`;
