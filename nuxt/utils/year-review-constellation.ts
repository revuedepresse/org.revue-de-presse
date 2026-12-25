// A medium's coverage as a vector over topics, and the similarity between two
// such vectors.
//
// Pure, like the aggregates it sits beside: the generator reads the snapshots
// and hands days in, nothing here touches a file.

import { classifyPost } from './topics';
import type { SnapshotRecord } from './year-review';
import { withinSharedWindow } from './year-review-comparison';

export type TopicProfile = Record<string, number>;

export type ConstellationEdge = { a: string; b: string; weight: number };

export const MIN_CLASSIFIED_POSTS = 5;

export const SIMILARITY_THRESHOLD = 0.8;

export const profilesFor = (
  days: { day: string; records: SnapshotRecord[] }[],
): Map<string, TopicProfile> => {
  const profiles = new Map<string, TopicProfile>();
  const classified = new Map<string, number>();

  for (const { records } of withinSharedWindow(days)) {
    for (const record of records) {
      const topics = classifyPost(record.text ?? '');
      if (topics.length === 0) continue;
      const profile = profiles.get(record.screen_name) ?? {};
      for (const topic of topics) profile[topic] = (profile[topic] ?? 0) + 1;
      profiles.set(record.screen_name, profile);
      classified.set(record.screen_name, (classified.get(record.screen_name) ?? 0) + 1);
    }
  }

  for (const [handle, count] of classified) {
    if (count < MIN_CLASSIFIED_POSTS) profiles.delete(handle);
  }

  return profiles;
};

export const cosine = (a: TopicProfile, b: TopicProfile): number => {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const value of Object.values(a)) normA += value * value;
  for (const [topic, value] of Object.entries(b)) {
    normB += value * value;
    const other = a[topic];
    if (other !== undefined) dot += other * value;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
};

export const edgesOf = (
  profiles: Map<string, TopicProfile>,
  threshold: number = SIMILARITY_THRESHOLD,
): ConstellationEdge[] => {
  const handles = [...profiles.keys()];
  const edges: ConstellationEdge[] = [];
  for (let i = 0; i < handles.length; i += 1) {
    for (let j = i + 1; j < handles.length; j += 1) {
      const a = handles[i] as string;
      const b = handles[j] as string;
      const weight = cosine(profiles.get(a) as TopicProfile, profiles.get(b) as TopicProfile);
      if (weight >= threshold) edges.push({ a, b, weight });
    }
  }
  return edges;
};
