/** Where a reader opens Bluesky. */
export const BLUESKY_SITE = 'https://bsky.app';
/** What answers questions about posts and accounts, without signing in. */
export const BLUESKY_PUBLIC_API = 'https://public.api.bsky.app';
/** What holds the accounts that sign in, unless one names its own. */
export const BLUESKY_ACCOUNT_HOST = 'https://bsky.social';

export const blueskyProfileUrl = (account: string): string => `${BLUESKY_SITE}/profile/${account}`;

/** The origins Bluesky serves pictures from. */
export const PICTURE_HOST = 'https://cdn.bsky.app';
export const VIDEO_HOST = 'https://video.bsky.app';
/** Where VIDEO_HOST redirects to. */
export const VIDEO_STORE_HOST = 'https://video.cdn.bsky.app';

/** Every origin a browser meets while loading a post's pictures. */
export const PICTURE_ORIGINS = [PICTURE_HOST, VIDEO_HOST, VIDEO_STORE_HOST];

const literally = (text: string): string => text.replaceAll('.', '\\.');

/** The only pictures the image service may resize, as netlify.toml states them. */
export const RESIZABLE_PICTURES = [
  `${literally(PICTURE_HOST)}/img/feed_thumbnail/.*`,
  `${literally(VIDEO_HOST)}/watch/.*/thumbnail\\.jpg`,
];

const RESIZABLE = new RegExp(`^(?:${RESIZABLE_PICTURES.join('|')})$`);

export const isResizablePicture = (address: string): boolean => RESIZABLE.test(address);

/** What follows the host in an address of that host, or nothing for any other. */
export const pathOnHost = (host: string, address: string): string | undefined =>
  address.startsWith(`${host}/`) ? address.slice(host.length) : undefined;

/** The small copy of an account's picture; any other address is left as it is. */
export const smallAvatar = (address: string): string =>
  address.replace(`${PICTURE_HOST}/img/avatar/`, `${PICTURE_HOST}/img/avatar_thumbnail/`);
