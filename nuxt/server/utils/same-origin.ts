/**
 * Whether a request was made from our own pages. A browser says so in one
 * header; over plain http on a name of our own it does not, and the origin it
 * sends with a post has to be the host it asked. Anything saying neither was
 * not made from a page.
 */
export const askedFromOurPages = (header: (name: string) => string | undefined): boolean => {
  const site = header('sec-fetch-site');
  if (site !== undefined) return site === 'same-origin';

  const origin = header('origin');
  const host = header('x-forwarded-host') ?? header('host');
  if (origin === undefined || host === undefined || !URL.canParse(origin)) return false;

  return new URL(origin).host === host.toLowerCase();
};
