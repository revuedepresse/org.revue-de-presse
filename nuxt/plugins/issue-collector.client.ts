// Reports what the page could not do.
//
// A phone has no console: a fault met while reading the review on one leaves
// no trace at all unless the page itself says so. Off unless
// NUXT_PUBLIC_ISSUE_COLLECTOR is set: to `readers`, a share of page loads
// report their errors, a few each; to anything else, a page says everything,
// warnings included, for whoever is working on it.
//
// I/O only: what a report holds lives in utils/issue-report.ts.

import { FROM_READERS, isAmongReporting, issueFrom, pageToName, worthSaying, type IssueSource } from '../utils/issue-report';

export default defineNuxtPlugin((nuxtApp) => {
  const { public: shared } = useRuntimeConfig();
  if (!shared.issueCollector) return;
  const fromReaders = shared.issueCollector === FROM_READERS;
  if (fromReaders && !isAmongReporting(shared.issueCollectorShare, Math.random())) return;

  const isWorthSaying = worthSaying();

  const send = (source: IssueSource): void => {
    const issue = issueFrom(source, {
      at: new Date().toISOString(),
      page: pageToName(window.location.href),
      agent: navigator.userAgent,
      viewport: { width: window.innerWidth, height: window.innerHeight },
    });
    if (fromReaders && !isWorthSaying(issue)) return;
    const body = JSON.stringify(issue);
    // A page that is going away still reports: sendBeacon survives the
    // navigation that fetch would be cancelled by.
    if (navigator.sendBeacon?.('/api/_issues', new Blob([body], { type: 'application/json' })))
      return;
    void fetch('/api/_issues', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined);
  };

  window.addEventListener('error', (event) => {
    send({ kind: 'error', error: event.error, message: event.message });
  });
  window.addEventListener('unhandledrejection', (event) => {
    send({ kind: 'rejection', error: event.reason });
  });

  nuxtApp.hook('vue:error', (error) => send({ kind: 'error', error }));
  nuxtApp.hook('app:error', (error) => send({ kind: 'error', error }));

  if (fromReaders) return;

  // console.warn and console.error, which is where Vue puts hydration
  // mismatches: kept in the console as well, so the page behaves as before.
  for (const level of ['warn', 'error'] as const) {
    const kept = console[level].bind(console);
    console[level] = (...args: unknown[]): void => {
      kept(...args);
      const held = args.find((argument) => argument instanceof Error);
      send({
        kind: level === 'warn' ? 'warning' : 'error',
        ...(held ? { error: held } : {}),
        message: args.map((argument) => String(argument)).join(' '),
      });
    };
  }
});
