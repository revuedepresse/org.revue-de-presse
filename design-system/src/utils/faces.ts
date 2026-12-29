// Asks the browser whether a picture arrives, and answers yes where there is
// no browser to ask.
export const faceLoads = (url: string): Promise<boolean> =>
  new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(true);
      return;
    }
    const probe = new Image();
    probe.onload = (): void => resolve(probe.naturalWidth > 0);
    probe.onerror = (): void => resolve(false);
    probe.src = url;
  });

// The faces that never arrived, kept by address so each is asked for once.
export const facesLost = async (
  urls: string[],
  known: Set<string>,
  named?: (url: string) => void,
): Promise<Set<string>> => {
  const lost = new Set(known);
  await Promise.all(
    urls
      .filter((url) => url !== '' && !lost.has(url))
      .map(async (url) => {
        if (await faceLoads(url)) return;

        lost.add(url);
        named?.(url);
      }),
  );
  return lost;
};
