import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

import type { Fetcher } from './gather.ts';

const MOST_REDIRECTS = 8;

const NOT_PUBLIC = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3],
] as const) {
  NOT_PUBLIC.addSubnet(network, prefix, 'ipv4');
}
for (const [network, prefix] of [
  ['::', 127], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['64:ff9b::', 96],
] as const) {
  NOT_PUBLIC.addSubnet(network, prefix, 'ipv6');
}

function isPublic(address: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
  if (mapped !== undefined) return isPublic(mapped);
  // An IPv4 address in its hexadecimal IPv6 spelling is never what a name resolves to.
  if (/^::ffff:/i.test(address)) return false;

  return !NOT_PUBLIC.check(address, isIP(address) === 6 ? 'ipv6' : 'ipv4');
}

async function resolvedAddresses(host: string): Promise<string[]> {
  return (await lookup(host, { all: true })).map(({ address }) => address);
}

type Means = {
  fetchImpl?: Fetcher;
  addressesOf?: (host: string) => Promise<string[]>;
};

async function refuseUnlessPublic(url: URL, addressesOf: (host: string) => Promise<string[]>): Promise<void> {
  if (url.protocol !== 'https:') throw new Error(`refused ${url.protocol} at ${url.host}`);

  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(host) === 0 ? await addressesOf(host) : [host];
  if (addresses.length === 0 || !addresses.every(isPublic)) {
    throw new Error(`refused ${url.host}, which is not a public address`);
  }
}

/** Fetches a page of the open web, checking every address a redirect leads to. */
export async function publicFetch(
  address: string,
  init: RequestInit = {},
  { fetchImpl = fetch, addressesOf = resolvedAddresses }: Means = {},
): Promise<Response> {
  let url = new URL(address);
  for (let hop = 0; hop <= MOST_REDIRECTS; hop += 1) {
    await refuseUnlessPublic(url, addressesOf);
    const response = await fetchImpl(url.href, { ...init, redirect: 'manual' });
    const location = response.headers.get('location');
    if (response.status < 300 || response.status > 399 || location === null) return response;

    await response.body?.cancel();
    url = new URL(location, url);
  }
  throw new Error(`too many redirects from ${address}`);
}
