import { z } from 'zod';
import { PUBLISHER_LISTS, type PublisherList } from '@revue-de-presse/social-shared/sidecar';

export class ThreadStateError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'ThreadStateError';
  }
}

export const EntrySchema = z.object({
  index: z.number().int().nonnegative(),
  containerId: z.string().min(1),
  postId: z.string().min(1).nullable(),
});

export const RecordSchema = z.object({
  date: z.string().min(1),
  list: z.enum(PUBLISHER_LISTS),
  entries: z.array(EntrySchema),
  completedAt: z.string().nullable(),
});

export type ThreadEntry = z.infer<typeof EntrySchema>;
export type ThreadRecord = z.infer<typeof RecordSchema>;

/** Remembers how a day's thread publish went, under one state path. */
export type StateStore = {
  readThreadRecord(path: string, date: string, list: PublisherList): Promise<ThreadRecord | null>;
  rememberContainer(path: string, date: string, list: PublisherList, index: number, containerId: string): Promise<void>;
  rememberPost(path: string, date: string, list: PublisherList, index: number, postId: string): Promise<void>;
  rememberCompletion(path: string, date: string, list: PublisherList): Promise<void>;
};
