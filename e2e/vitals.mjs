import { chromium } from '@playwright/test';

const WATCH = `
  window.__v = { cls: 0, lcp: 0, shifts: [] };
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) {
      if (e.hadRecentInput) continue;
      window.__v.cls += e.value;
      if (e.value > 0.01) window.__v.shifts.push({ value: +e.value.toFixed(4), sources: (e.sources || []).map((s) => s.node ? (s.node.tagName + '.' + ((s.node.className + '') || '').split(' ')[0]) : '?') });
    }
  }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) window.__v.lcp = Math.round(e.startTime);
  }).observe({ type: 'largest-contentful-paint', buffered: true });
`;

const b = await chromium.launch();
for (const width of [1280, 390]) {
  for (const tab of ['chronologie', 'carte', 'sujets']) {
    const ctx = await b.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, serviceWorkers: 'block' });
    const p = await ctx.newPage();
    await p.addInitScript(WATCH);
    const started = Date.now();
    await p.goto(`http://127.0.0.1:3010/revue-de-l-annee-2026?onglet=${tab}&liste=fr`, { waitUntil: 'load' });
    await p.waitForTimeout(5000);
    const v = await p.evaluate(() => ({ ...window.__v, cls: +window.__v.cls.toFixed(4) }));
    const nav = await p.evaluate(() => {
      const n = performance.getEntriesByType('navigation')[0];
      return n ? { ttfb: Math.round(n.responseStart), dcl: Math.round(n.domContentLoadedEventEnd) } : {};
    });
    console.log(`${width} ${tab}: cls=${v.cls} lcp=${v.lcp}ms ttfb=${nav.ttfb}ms load=${Date.now() - started}ms shifts=${JSON.stringify(v.shifts.slice(0, 3))}`);
    await ctx.close();
  }
}
await b.close();
