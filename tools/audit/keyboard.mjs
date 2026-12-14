// Tastaturbedienung je Zustand (1440x900): Tab-Reihenfolge, sichtbarer Fokus, Escape, Fokus nach Wechsel,
// dazu laufende Animationen mit und ohne "prefers-reduced-motion". node keyboard.mjs  -> .audit-out/keyboard.json
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { AUDIT, SHOTS, STATES, VIEWPORTS, withBrowser, openPage, wait, settleSaves } from './lib.mjs';

const WANT = /^(02|05|10|11|12|13|14|15|20|22|24|30|31|34|40|41|50|60|61|63|70|71|73)-/;

const describe = () => {
  const el = document.activeElement;
  if (!el || el === document.body) return null;
  const s = getComputedStyle(el);
  const snap = (cs) => [cs.outlineStyle, cs.outlineWidth, cs.outlineColor, cs.boxShadow, cs.borderColor, cs.backgroundColor].join('|');
  const focused = snap(s);
  const outline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 ? `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}` : 'none';
  const r = el.getBoundingClientRect();
  const cx = Math.min(Math.max(r.x + r.width / 2, 0), innerWidth - 1), cy = Math.min(Math.max(r.y + r.height / 2, 0), innerHeight - 1);
  const top = document.elementFromPoint(cx, cy);
  el.blur();
  const blurred = snap(getComputedStyle(el));
  el.focus({ focusVisible: true });
  return {
    tag: el.tagName.toLowerCase(), name: (el.getAttribute('aria-label') || el.textContent || el.getAttribute('role') || '').trim().replace(/\s+/g, ' ').slice(0, 40),
    visibleChange: focused !== blurred, outline,
    obscured: !(top && (el === top || el.contains(top) || top.contains(el) || getComputedStyle(top).pointerEvents === 'none')),
    offscreen: r.bottom < 0 || r.top > innerHeight,
  };
};

const animations = () => document.getAnimations().filter((a) => a.playState === 'running')
  .reduce((acc, a) => {
    const k = a.animationName || a.transitionProperty || 'waapi';
    const inf = a.effect?.getTiming().iterations === Infinity;
    if (inf) { acc.infinite += 1; acc.names[k] = (acc.names[k] || 0) + 1; }
    return acc;
  }, { infinite: 0, names: {} });

const out = {};
await withBrowser(VIEWPORTS.d1440, async (context) => {
  await settleSaves(context);
  for (const [name, opts, steps] of STATES) {
    if (!WANT.test(name)) continue;
    const page = await openPage(context, opts);
    const entry = {};
    try {
      await steps(page);
      entry.animations = await page.evaluate(animations);
      entry.focusAfterNavigation = await page.evaluate(() => (document.activeElement === document.body ? 'body' : (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent || '').trim().slice(0, 40)));
      const stops = [];
      let first = null;
      for (let i = 0; i < 60; i++) {
        await page.keyboard.press('Tab');
        await wait(200);
        const d = await page.evaluate(describe);
        if (!d) { stops.push({ name: '(body/browser)' }); continue; }
        const id = `${d.tag}|${d.name}`;
        if (first === id && i > 1) break;
        first ??= id;
        stops.push(d);
        if (((i === 2 && !/^1[01]-/.test(name)) || (i === 12 && /^1[01]-/.test(name))) && /^(10|11|20|31|34|50|60)-/.test(name)) await page.screenshot({ path: path.join(SHOTS, `${name}__fokus.png`) });
      }
      entry.stops = stops;
      const before = await page.evaluate(() => document.querySelector('main')?.innerText.slice(0, 80) + '|' + !!document.querySelector('[role=dialog],[role=menu]'));
      await page.keyboard.press('Escape');
      await wait(900);
      const after = await page.evaluate(() => document.querySelector('main')?.innerText.slice(0, 80) + '|' + !!document.querySelector('[role=dialog],[role=menu]'));
      entry.escapeChanges = before !== after;
      await page.close();
      const reduced = await openPage(context, opts);
      await reduced.emulateMedia({ reducedMotion: 'reduce' });
      await steps(reduced);
      entry.animationsReducedMotion = await reduced.evaluate(animations);
      await reduced.close();
    } catch (e) {
      entry.error = e.message.split('\n')[0];
    }
    out[name] = entry;
    writeFileSync(path.join(AUDIT, 'keyboard.json'), JSON.stringify(out, null, 1));
    const s = entry.stops?.filter((x) => x.tag) || [];
    console.log(name, 'stops', s.length, 'ohneFokusAenderung', s.filter((x) => !x.visibleChange).length, 'verdeckt', s.filter((x) => x.obscured).length, 'esc', entry.escapeChanges, 'anim', entry.animations?.infinite, '/', entry.animationsReducedMotion?.infinite, entry.error || '');
  }

  // Funktionale Proben
  const probes = {};
  const p = await openPage(context, { save: 'mid' });
  await STATES.find((s) => s[0].startsWith('11-'))[2](p);
  const labels = [];
  for (let i = 0; i < 25; i++) { await p.keyboard.press('Tab'); labels.push(await p.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim().slice(0, 30))); }
  probes.tabReihenfolgeKarte = labels;
  await p.close();
  // Leertaste und Fokus nach Spin/Screenwechsel prüft probes.mjs.
  writeFileSync(path.join(AUDIT, 'keyboard-probes.json'), JSON.stringify(probes, null, 1));
  console.log(JSON.stringify(probes));
});
