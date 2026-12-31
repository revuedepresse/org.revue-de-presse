import type { PlatformDescriptor } from './platforms.ts';

/** Reads the evidence a page carries, wherever in its markup it sits. */
export type HtmlReader = {
  usernamesIn(html: string, descriptor: PlatformDescriptor): string[];
  sameAsUsernames(html: string, descriptor: PlatformDescriptor): string[];
  pageDeclaresWebsite(html: string, website: string): boolean;
  pageNamesPublisher(html: string, publisherHandle: string): boolean;
};
