// Classifies a post's text into topics by keyword.
//
// The keyword list is an input: utils/topics.config.json is read, never
// written. Regexes are built once at module load because the generator calls
// classifyPost once per post per year, which is tens of thousands of calls.

import rawConfig from './topics.config.json';

export type TopicConfig = Record<string, { keywords: string[] }>;

export const TOPIC_CONFIG: TopicConfig = rawConfig as TopicConfig;

export const TOPIC_LABELS: string[] = Object.keys(TOPIC_CONFIG).sort();

export const normalizeTopicText = (value: string): string =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const escapeForRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// \w excludes the accented letters normalizeTopicText has already folded away,
// so a plain word boundary is enough once both sides are normalized.
const keywordPattern = (keyword: string): RegExp =>
  new RegExp(`(?<!\\w)${escapeForRegExp(normalizeTopicText(keyword))}(?!\\w)`);

const compile = (config: TopicConfig): Map<string, RegExp[]> =>
  new Map(
    Object.entries(config).map(([topic, { keywords }]) => [topic, keywords.map(keywordPattern)]),
  );

const defaultPatterns = compile(TOPIC_CONFIG);

export const classifyPost = (text: string, config?: TopicConfig): string[] => {
  if (!text) return [];
  const patterns = config === undefined ? defaultPatterns : compile(config);
  const normalized = normalizeTopicText(text);
  const topics: string[] = [];
  for (const [topic, expressions] of patterns) {
    if (expressions.some((expression) => expression.test(normalized))) topics.push(topic);
  }
  return topics;
};
