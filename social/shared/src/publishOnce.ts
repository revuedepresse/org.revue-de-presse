import {
  type Publication,
  alreadyPublished,
  publicationReference,
  recordPublication,
} from './publicationRecord.ts';

/** The code a run returns when the day it was asked for is already out. */
export const ALREADY_OUT = 8;

export type PublishOnceOutcome =
  | { state: 'published'; reference: string }
  | { state: 'already-out'; reference: string };

export type PublishOnceOptions = {
  /** The record that says what has gone out. */
  path: string;
  what: Publication;
  /** Sends it out, and answers with whatever names what went out. */
  publish: () => Promise<string>;
  /** Send it again, though it has gone out before. */
  again?: boolean;
};

export async function publishOnce(options: PublishOnceOptions): Promise<PublishOnceOutcome> {
  const { path, what, publish, again = false } = options;

  if (!again && (await alreadyPublished(path, what))) {
    return { state: 'already-out', reference: (await publicationReference(path, what)) ?? '' };
  }

  const reference = await publish();

  await recordPublication(path, what, reference, { again });

  return { state: 'published', reference };
}
