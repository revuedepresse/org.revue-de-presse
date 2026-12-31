// Lets the edge keep the pages a reader sees, so that most visits do not wait
// for the function to start. Browsers still ask each time.

import { setResponseHeader } from 'h3';
import { defineNitroPlugin } from 'nitropack/runtime/plugin';
import { pageHoldFor, type RenderedReading } from '../utils/page-hold';

declare module 'h3' {
  interface H3EventContext {
    /** What the page shows, said by the page itself. */
    rdpReading?: RenderedReading;
  }
}

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:response', (response, { event }) => {
    if (typeof response.body !== 'string') return;
    if (!/^\s*<!DOCTYPE html>/i.test(response.body)) return;

    const hold = pageHoldFor({
      path: event.path,
      status: response.statusCode ?? event.node.res.statusCode,
      reading: event.context.rdpReading,
    });
    if (hold === undefined) return;

    setResponseHeader(event, 'Netlify-CDN-Cache-Control', hold);
    setResponseHeader(event, 'Netlify-Vary', 'query,header=Sec-CH-UA-Mobile');
  });
});
