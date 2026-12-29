// The record of which publications a render shows, written beside the video.

import { readFile, rename, stat, writeFile } from 'node:fs/promises';
import type { Stats } from 'node:fs';
import { join } from 'node:path';
import type {
  LegacyPublisherListId,
  PublisherListId,
} from '@revue-de-presse/addresses/publisher-lists';
import type { Highlight } from './revueDePresseClient.ts';

export type PublisherList = Extract<
  PublisherListId | LegacyPublisherListId,
  'fr' | 'coop-medias' | 'us'
>;

export const PUBLISHER_LISTS = Object.keys({
  fr: true,
  'coop-medias': true,
  us: true,
} satisfies Record<PublisherList, true>) as readonly PublisherList[];

const VERSION = 1;

export type PhotographedPublication = {
  // Position in the pan, from 1.
  rank: number;
  screenName: string;
  publicationId: string;
  url: string;
  text: string;
  date: string;
};

export type Sidecar = {
  version: typeof VERSION;
  date: string;
  list: PublisherList;
  ranking: string;
  photographed: PhotographedPublication[];
};

export class SidecarError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'SidecarError';
  }
}

/**
 * The name a day's artefacts share, without extension.
 *
 * One producer writes the video, the caption and the sidecar under this name
 * and another reads them back by it, so the rule has to be the same rule and
 * not two that agree today. A variant renames the set, which is why it cannot
 * be a detail of the writer alone: a reader that does not know about it looks
 * for a file nobody wrote.
 */
export function fileBaseFor(
  date: string,
  list: PublisherList,
  variant?: string,
): string {
  if (variant !== undefined && variant !== '') return `${date}-${variant}`;
  return list === 'fr' ? date : `${date}-${list}`;
}

export function sidecarPathFor(outDir: string, fileBase: string): string {
  return join(outDir, `${fileBase}.photographed.json`);
}

export function buildSidecar(
  photographed: readonly string[],
  ranked: readonly Highlight[],
  context: { date: string; list: PublisherList; ranking: string },
): Sidecar {
  return {
    version: VERSION,
    date: context.date,
    list: context.list,
    ranking: context.ranking,
    photographed: photographed.map((handle, index) => {
      const found = ranked.find((highlight) => highlight.screenName === handle);
      if (found === undefined) {
        throw new SidecarError(
          `no ranked publication for the photographed handle ${handle} on ${context.date} (${context.list})`,
        );
      }

      return {
        rank: index + 1,
        screenName: found.screenName,
        publicationId: found.publicationId,
        url: found.url,
        text: found.text,
        date: found.date,
      };
    }),
  };
}

export async function writeSidecarFile(
  outDir: string,
  fileBase: string,
  sidecar: Sidecar,
): Promise<string> {
  const path = sidecarPathFor(outDir, fileBase);
  const tmp = `${path}.tmp`;
  await writeFile(tmp, JSON.stringify(sidecar, null, 2));
  await rename(tmp, path);
  return path;
}

export async function readSidecarFile(path: string): Promise<Sidecar> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(path, 'utf8'));
  } catch (err) {
    throw new SidecarError(`cannot read JSON from ${path}: ${(err as Error).message}`, err);
  }

  try {
    return sidecarFrom(parsed);
  } catch (err) {
    throw new SidecarError(`${path} is not a sidecar: ${(err as Error).message}`, err);
  }
}

function sidecarFrom(value: unknown): Sidecar {
  const fields = objectAt(value, 'the document');
  if (fields.version !== VERSION) {
    throw new SidecarError(`unknown version ${JSON.stringify(fields.version)}`);
  }

  const list = PUBLISHER_LISTS.find((known) => known === fields.list);
  if (list === undefined) {
    throw new SidecarError(`unknown list ${JSON.stringify(fields.list)}`);
  }

  if (!Array.isArray(fields.photographed)) {
    throw new SidecarError('photographed is not an array');
  }

  return {
    version: VERSION,
    date: stringAt(fields.date, 'date'),
    list,
    ranking: stringAt(fields.ranking, 'ranking'),
    photographed: fields.photographed.map(publicationFrom),
  };
}

function publicationFrom(value: unknown, index: number): PhotographedPublication {
  const at = `photographed[${index}]`;
  const fields = objectAt(value, at);
  if (fields.rank !== index + 1) {
    throw new SidecarError(`${at}.rank is ${JSON.stringify(fields.rank)}, expected ${index + 1}`);
  }

  return {
    rank: fields.rank,
    screenName: stringAt(fields.screenName, `${at}.screenName`),
    publicationId: stringAt(fields.publicationId, `${at}.publicationId`),
    url: stringAt(fields.url, `${at}.url`),
    text: stringAt(fields.text, `${at}.text`),
    date: stringAt(fields.date, `${at}.date`),
  };
}

function objectAt(value: unknown, at: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new SidecarError(`${at} is not an object`);
  }
  return value as Record<string, unknown>;
}

function stringAt(value: unknown, at: string): string {
  if (typeof value !== 'string') {
    throw new SidecarError(`${at} is not a string`);
  }
  return value;
}

/**
 * Whether a day's video and sidecar are both present and describe that day.
 *
 * The production run names its artefacts for the day they describe, so a run
 * repeated for the same day would capture the same page and render the same
 * frames again. Reuse is only safe when the sidecar names this day and list —
 * one from another day cannot stand in — and when it is no older than the
 * video, which is the invariant the run keeps by removing it before starting.
 */
export async function artefactsHoldFor(params: {
  videoPath: string;
  sidecarPath: string;
  date: string;
  list: PublisherList;
}): Promise<boolean> {
  let video: Stats;
  let sidecarFile: Stats;
  try {
    [video, sidecarFile] = await Promise.all([stat(params.videoPath), stat(params.sidecarPath)]);
  } catch {
    return false;
  }

  if (video.size === 0 || sidecarFile.size === 0) return false;
  if (sidecarFile.mtimeMs < video.mtimeMs) return false;

  let sidecar: Sidecar;
  try {
    sidecar = await readSidecarFile(params.sidecarPath);
  } catch {
    return false;
  }

  return sidecar.date === params.date && sidecar.list === params.list;
}
