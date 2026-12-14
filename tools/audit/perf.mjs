// Lade-Kennzahlen gegen den Produktions-Build (vite preview): Bytes, Requests, FCP, LCP, CLS, Long Tasks, Konsole.
// node perf.mjs  -> .audit-out/perf.json
// Jedes Profil läuft RUNS-mal (Standard 3); je Zahl steht der Median im Ergebnis.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { AUDIT, PROD, VIEWPORTS, withBrowser, openPage, wait } from './lib.mjs';

const observe = () => {
  window.__m = { lcp: 0, cls: 0, long: [] };
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.long.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true });
};

const profiles = { ungedrosselt: null, mobil: { cpu: 4, latency: 150, down: (1.6e6) / 8, up: (750e3) / 8 } };
const RUNS = Number(process.env.RUNS || 3);
const median = (values) => {
  const first = values[0];
  if (typeof first === 'number') return [...values].sort((a, b) => a - b)[values.length >> 1];
  if (Array.isArray(first) || first === null || typeof first !== 'object') return first;
  const keys = new Set(values.flatMap((v) => Object.keys(v || {})));
  return Object.fromEntries([...keys].map((k) => [k, median(values.map((v) => v?.[k]).filter((v) => v !== undefined))]));
};
const out = {};
for (const [pname, throttle] of Object.entries(profiles)) {
  const runs = [];
  for (let run = 0; run < RUNS; run++) await withBrowser({ ...VIEWPORTS.m390, serviceWorkers: 'block' }, async (context) => {
    await context.addInitScript(observe);
    const cdp0 = await context.newCDPSession(context.pages()[0] || (await context.newPage()));
    await cdp0.send('Network.clearBrowserCache');
    const log = [];
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    if (throttle) {
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle.cpu });
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: throttle.latency, downloadThroughput: throttle.down, uploadThroughput: throttle.up });
    }
    const reqs = new Map();
    cdp.on('Network.responseReceived', (e) => reqs.set(e.requestId, { url: e.response.url, type: e.type, bytes: 0 }));
    cdp.on('Network.loadingFinished', (e) => { const r = reqs.get(e.requestId); if (r) r.bytes = e.encodedDataLength; });
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log.push(`${m.type()}: ${m.text().slice(0, 160)}`); });
    page.on('pageerror', (e) => log.push(`pageerror: ${e.message}`));
    const data = JSON.stringify({ version: 1, savedAt: Date.now() + 600e3, state: { hasCompletedOnboarding: true, coins: 48750, level: 9, workers: { cashier: 12, host: 6 } } });
    await page.addInitScript((d) => localStorage.setItem('casino-idle-slots:v1', d), data);
    const summary = () => {
      const list = [...reqs.values()].filter((r) => !r.url.startsWith('data:'));
      const byType = {};
      for (const r of list) { byType[r.type] ||= { n: 0, kB: 0 }; byType[r.type].n++; byType[r.type].kB += r.bytes / 1024; }
      for (const v of Object.values(byType)) v.kB = Math.round(v.kB);
      return { requests: list.length, kB: Math.round(list.reduce((a, r) => a + r.bytes, 0) / 1024), byType, groesste: list.sort((a, b) => b.bytes - a.bytes).slice(0, 6).map((r) => `${Math.round(r.bytes / 1024)} kB ${r.url.split('/').pop().slice(0, 60)}`), fremdHosts: [...new Set(list.map((r) => new URL(r.url).host))] };
    };
    const metrics = () => page.evaluate(() => ({
      fcp: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime || 0), lcp: Math.round(window.__m.lcp), cls: +window.__m.cls.toFixed(3),
      longTasks: window.__m.long.length, longSumme: window.__m.long.reduce((a, b) => a + b, 0), longMax: Math.max(0, ...window.__m.long),
      dom: document.getElementsByTagName('*').length, heapMB: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576),
    }));
    const r = {};
    await page.goto(PROD, { waitUntil: 'load', timeout: 90000 });
    await page.getByRole('button', { name: /Weiterspielen/ }).waitFor({ timeout: 90000 });
    r.startbuttonNachMs = await page.evaluate(() => Math.round(performance.now()));
    await wait(4000);
    r.erstlade = { ...summary(), ...(await metrics()) };
    await page.getByRole('button', { name: /Weiterspielen/ }).click();
    await wait(5000);
    r.nachKarte = { ...summary(), ...(await metrics()) };
    await page.evaluate(() => { window.__m.long = []; });
    await wait(10000);
    r.leerlaufKarte10s = await metrics();
    await page.locator('button[aria-label="Classic Lounge"]').click();
    await wait(1500);
    await page.evaluate(() => { window.__m.long = []; window.__f = []; let last = performance.now(); const tick = (t) => { window.__f.push(t - last); last = t; if (window.__f.length < 180) requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    await page.getByRole('button', { name: /^Drehen/ }).click();
    await wait(4000);
    r.einSpin = await page.evaluate(() => { const f = window.__f.slice(1).sort((a, b) => a - b); return { frames: f.length, p95FrameMs: Math.round(f[Math.floor(f.length * 0.95)] || 0), maxFrameMs: Math.round(f.at(-1) || 0), longTasks: window.__m.long.length }; });
    r.gesamt = summary();
    r.konsole = [...new Set(log)];
    runs.push(r);
  });
  out[pname] = median(runs);
  out[pname].konsole = [...new Set(runs.flatMap((r) => r.konsole))];
}
writeFileSync(path.join(AUDIT, 'perf.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
