
const LENT_HOSTS = ['bsky.social'];

const TWO_PART_SUFFIXES = ['co.uk', 'com.au', 'co.nz', 'com.br', 'co.jp'];

export function websiteFor(handle: string): string | null {
  const host = handle.trim().toLowerCase().replace(/^www\./, '');
  const labels = host.split('.');
  if (labels.length < 2 || labels.some((label) => label === '')) {
    return null;
  }

  if (LENT_HOSTS.some((lent) => host === lent || host.endsWith(`.${lent}`))) {
    return null;
  }

  const lastTwo = labels.slice(-2).join('.');
  const take = TWO_PART_SUFFIXES.includes(lastTwo) ? 3 : 2;

  return labels.length <= take ? host : labels.slice(-take).join('.');
}
