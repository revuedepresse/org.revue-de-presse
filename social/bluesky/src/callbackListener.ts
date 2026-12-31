import { createServer } from 'node:http';

function answerIn(target: string | undefined, redirect: URL): URLSearchParams | 'elsewhere' | null {
  let url: URL;
  try {
    url = new URL(target ?? '/', redirect.origin);
  } catch {
    return null;
  }
  if (url.pathname !== redirect.pathname) return 'elsewhere';

  const { searchParams: params } = url;
  const answers = Boolean(params.get('code') || params.get('error')) && Boolean(params.get('state'));
  return answers ? params : null;
}

/** Waits for the browser to bring an authorization back, past whatever else knocks. */
export function listenForCallback(redirect: URL, port: number): Promise<URLSearchParams> {
  return new Promise((resolve, reject) => {
    const server = createServer((req, res) => {
      const answer = answerIn(req.url, redirect);
      if (answer === 'elsewhere') {
        res.writeHead(404).end('not found');
        return;
      }
      if (answer === null) {
        res.writeHead(400).end('not an authorization answer');
        return;
      }
      res
        .writeHead(200, { 'content-type': 'text/plain', connection: 'close' })
        .end('OK — you can close this tab.');
      server.close();
      resolve(answer);
    });
    server.on('error', reject);
    server.listen(port, '127.0.0.1');
  });
}
