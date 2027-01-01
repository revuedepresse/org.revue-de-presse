/** Where a reader opens Bluesky; the site's tests hold it to the shared addresses. */
export const BLUESKY = 'https://bsky.app';

export const blueskyProfile = (handle: string): string => `${BLUESKY}/profile/${handle}`;
