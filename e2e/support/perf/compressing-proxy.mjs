// What the host in front of the app does, and the preview server does not:
// compress text on the way out. Measuring the raw preview tells you how the
// page would behave on a host nobody uses — the year review's own document
// is 700 KB uncompressed and 160 KB gzipped, which is four seconds of a slow
// connection either side of the truth.
//
// Started as a web server of the perf projects; it forwards everything to the
// preview and gzips what a browser would receive gzipped.
import { createServer, request } from 'node:http';
import { gzipSync } from 'node:zlib';

const PORT = Number(process.env.PROXY_PORT ?? 3011);
const TARGET = process.env.PROXY_TARGET ?? 'http://127.0.0.1:3001';
const target = new URL(TARGET);

const COMPRESSIBLE = /^(?:text\/|application\/(?:json|javascript|xml)|image\/svg)/;

createServer((incoming, answer) => {
  const headers = { ...incoming.headers, host: target.host };
  // Ask upstream for plain bytes: this proxy decides the encoding.
  delete headers['accept-encoding'];

  const upstream = request(
    { hostname: target.hostname, port: target.port, path: incoming.url, method: incoming.method, headers },
    (reply) => {
      const chunks = [];
      reply.on('data', (chunk) => chunks.push(chunk));
      reply.on('end', () => {
        const body = Buffer.concat(chunks);
        const type = String(reply.headers['content-type'] ?? '');
        const wanted = String(incoming.headers['accept-encoding'] ?? '').includes('gzip');
        const out = { ...reply.headers };
        delete out['content-length'];
        delete out['content-encoding'];

        if (wanted && COMPRESSIBLE.test(type) && body.length > 1024) {
          const packed = gzipSync(body);
          answer.writeHead(reply.statusCode ?? 200, {
            ...out,
            'content-encoding': 'gzip',
            'content-length': String(packed.length),
            vary: 'Accept-Encoding',
          });
          answer.end(packed);
          return;
        }

        answer.writeHead(reply.statusCode ?? 200, { ...out, 'content-length': String(body.length) });
        answer.end(body);
      });
    },
  );

  upstream.on('error', () => {
    answer.writeHead(502);
    answer.end('upstream unreachable');
  });

  incoming.pipe(upstream);
}).listen(PORT, '127.0.0.1', () => {
  // eslint-disable-next-line no-console
  console.log(`compressing proxy on ${PORT} → ${TARGET}`);
});
