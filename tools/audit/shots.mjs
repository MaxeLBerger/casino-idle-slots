// Screenshots + Messungen je Zustand und Viewport: axe, Touch-Ziele, Überlauf, Schriftgrößen, Konsole.
// node shots.mjs [Filter-Regex]   Ergebnis: .audit-out/screens/*.png, .audit-out/metrics.json
// Ohne Filter beginnt metrics.json leer, mit Filter werden nur die getroffenen Zustände ersetzt.
import { writeFileSync, readFileSync } from 'node:fs';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { AUDIT, SHOTS, STATES, VIEWPORTS, withBrowser, openPage, wait, exists, settleSaves } from './lib.mjs';

const filter = new RegExp(process.argv[2] || '.');
const outFile = path.join(AUDIT, 'metrics.json');
const results = process.argv[2] && exists(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : {};

const domProbe = () => {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const dialog = document.querySelector('[role="dialog"], [role="menu"], [role="listbox"]');
  const root = dialog || document.body;
  const visible = (el) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  };
  const name = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('role') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
  const targets = [...root.querySelectorAll('button, a[href], input, select, summary, [role="switch"], [role="tab"], [role="slider"], [role="menuitem"], [role="option"], [role="combobox"]')]
    .filter(visible)
    .map((el) => {
      // Schalter in einem <label> sind über die ganze Zeile bedienbar.
      const hit = el.closest('label') || el;
      const r = hit.getBoundingClientRect();
      return { name: name(el), w: Math.round(r.width), h: Math.round(r.height) };
    });
  const small = targets.filter((t) => t.w < 44 || t.h < 44);
  const overflow = [];
  const clippedX = (el) => {
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const o = getComputedStyle(a).overflowX;
      if (o === 'hidden' || o === 'auto' || o === 'scroll') {
        const r = a.getBoundingClientRect();
        if (r.right <= vw + 1 && r.left >= -1) return true;
      }
    }
    return false;
  };
  for (const el of root.querySelectorAll('*')) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if ((r.right > vw + 1 || r.left < -1) && !clippedX(el) && el.children.length === 0) overflow.push({ name: name(el) || el.className.toString().slice(0, 40), left: Math.round(r.left), right: Math.round(r.right) });
  }
  // Scrollcontainer, die horizontal scrollen (versteckter Inhalt)
  const hscroll = [...root.querySelectorAll('*')]
    .filter((el) => visible(el) && el.scrollWidth > el.clientWidth + 2 && ['auto', 'scroll', 'hidden'].includes(getComputedStyle(el).overflowX) && el.clientWidth > 40)
    .filter((el) => !el.closest('.reel, .truncate') && !el.matches('.truncate, .reel-window, .line-clamp-1, .line-clamp-2'))
    .map((el) => ({ cls: el.className.toString().slice(0, 60), hidden: el.scrollWidth - el.clientWidth, overflowX: getComputedStyle(el).overflowX }))
    .slice(0, 6);
  const truncated = [...root.querySelectorAll('.truncate, .line-clamp-1, .line-clamp-2')]
    .filter((el) => visible(el) && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1))
    .map(name);
  const texts = [...root.querySelectorAll('*')].filter((el) => visible(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
  const sizes = {};
  for (const el of texts) { const s = parseFloat(getComputedStyle(el).fontSize); sizes[s] = (sizes[s] || 0) + 1; }
  const under12 = Object.entries(sizes).filter(([s]) => +s < 12).reduce((a, [, n]) => a + n, 0);
  // Überlappungen zwischen Beschriftungen/Schildern auf der Karte
  const overlaps = [];
  const chips = [...document.querySelectorAll('.pointer-events-none.z-\\[60\\] > div > *, .pointer-events-none.z-\\[60\\] > span > span')].filter(visible);
  for (let i = 0; i < chips.length; i++) for (let j = i + 1; j < chips.length; j++) {
    const a = chips[i].getBoundingClientRect(), b = chips[j].getBoundingClientRect();
    const x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    if (x > 1 && y > 1) overlaps.push(`${name(chips[i])} <> ${name(chips[j])} (${Math.round(x)}x${Math.round(y)})`);
  }
  const offscreenChips = chips.filter((c) => { const r = c.getBoundingClientRect(); return r.left < 0 || r.right > vw; }).map(name);
  let scrollExtra = 0;
  for (const el of document.querySelectorAll('*')) {
    const o = getComputedStyle(el).overflowY;
    if ((o === 'auto' || o === 'scroll') && el.scrollHeight - el.clientHeight > scrollExtra && el.clientHeight > vh / 2) scrollExtra = el.scrollHeight - el.clientHeight;
  }
  return {
    docOverflow: document.documentElement.scrollWidth - vw,
    targets: targets.length, smallTargets: small, overflow: overflow.slice(0, 8), hscroll, truncated, textNodes: texts.length, under12,
    minFont: Math.min(...Object.keys(sizes).map(Number)), overlaps, offscreenChips, scrollExtra,
    h1: [...document.querySelectorAll('h1')].map((h) => h.textContent.trim()), mains: document.querySelectorAll('main').length,
    broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src),
    bg: getComputedStyle(document.body).backgroundColor, font: getComputedStyle(document.body).fontFamily.slice(0, 40),
    focusAfter: document.activeElement === document.body ? 'body' : name(document.activeElement),
  };
};

for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
  await withBrowser(vp, async (context) => {
    await settleSaves(context);
    for (const [name, opts, steps, extra = {}] of STATES) {
      if (!filter.test(name) || (extra.only && !extra.only.includes(vpName))) continue;
      const key = `${name}__${vpName}`;
      const log = [];
      let page;
      try {
        page = await openPage(context, { ...opts, log });
        await steps(page);
        await page.screenshot({ path: path.join(SHOTS, `${key}.png`) });
        const probe = await page.evaluate(domProbe);
        const axe = await new AxeBuilder({ page }).analyze();
        const violations = axe.violations.map((v) => ({
          id: v.id, impact: v.impact, nodes: v.nodes.length,
          sample: v.nodes.slice(0, 3).map((n) => ({ t: n.target.join(' ').slice(0, 90), m: (n.any[0]?.message || n.failureSummary || '').slice(0, 160) })),
        }));
        results[key] = { ...probe, violations, console: [...new Set(log)] };
        if (vpName === 'm390' && !extra.still && probe.scrollExtra > 20) {
          await page.setViewportSize({ width: 390, height: Math.min(844 + probe.scrollExtra, 4000) });
          await wait(500);
          await page.screenshot({ path: path.join(SHOTS, `${key}__lang.png`) });
          await page.setViewportSize(vp.viewport);
        }
        console.log('ok', key);
      } catch (e) {
        results[key] = { error: e.message.slice(0, 300), console: log };
        console.log('FAIL', key, e.message.split('\n')[0]);
        if (page) await page.screenshot({ path: path.join(SHOTS, `${key}__fehler.png`) }).catch(() => {});
      }
      await page?.close().catch(() => {});
      writeFileSync(outFile, JSON.stringify(results, null, 1));
    }
  });
}
