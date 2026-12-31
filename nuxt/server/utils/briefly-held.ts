/**
 * Answers held for a short while, so that asking the same thing many ways at
 * once asks upstream once. A failure, or no answer, is never held.
 */
export const brieflyHeld = <T>({
  forMs,
  most,
  now = Date.now,
}: {
  forMs: number;
  most: number;
  now?: () => number;
}): ((key: string, read: () => Promise<T | undefined>) => Promise<T | undefined>) => {
  const held = new Map<string, { until: number; answer: Promise<T | undefined> }>();

  return (key, read) => {
    const already = held.get(key);
    if (already !== undefined && now() <= already.until) return already.answer;

    const entry = { until: now() + forMs, answer: read() };
    const forget = (): void => {
      if (held.get(key) === entry) held.delete(key);
    };
    held.delete(key);
    held.set(key, entry);
    entry.answer.then((answer) => {
      if (answer === undefined) forget();
    }, forget);

    const [oldest] = held.keys();
    if (held.size > most && oldest !== undefined) held.delete(oldest);

    return entry.answer;
  };
};
