#!/usr/bin/env -S tsx
/**
 * Serve a staged web manifest and its icons on the loopback interface.
 *
 * Usage: tsx scripts/serve-manifest.ts <directory> <port>
 *
 * Stands in for the production webManifestUrl while bubblewrap fetches it.
 * Prints one ready line once the socket is bound, so the caller can wait for
 * the server instead of guessing with a sleep.
 */
import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';

import { contentTypeFor, resolveWithin } from '../utils/static-serving';

const HOST = '127.0.0.1';
const [directory, port] = process.argv.slice(2);

if (directory === undefined || port === undefined || !/^[0-9]+$/.test(port)) {
  process.stderr.write('usage: serve-manifest.ts <directory> <port>\n');
  process.exit(2);
}

const server = createServer((request, response) => {
  const file = resolveWithin(directory, request.url ?? '');
  let size: number;

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405).end();

    return;
  }

  if (file === undefined) {
    response.writeHead(404).end();

    return;
  }

  try {
    const found = statSync(file);
    if (!found.isFile()) {
      throw new Error('not a file');
    }
    size = found.size;
  } catch {
    response.writeHead(404).end();

    return;
  }

  response.writeHead(200, {
    'content-type': contentTypeFor(file),
    'content-length': String(size),
    'cache-control': 'no-store',
  });

  if (request.method === 'HEAD') {
    response.end();

    return;
  }

  createReadStream(file).pipe(response);
});

server.listen(Number(port), HOST, () => {
  process.stdout.write(`serving ${directory} on http://${HOST}:${port}\n`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
