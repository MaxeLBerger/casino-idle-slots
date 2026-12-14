// Vergleicht Messergebnisse mit der Baseline. Exit 1 bei Verschlechterung.
// node compare.mjs <baselineDir> <aktuellDir> [--only=build,summary]
// Toleranzen: Größen +1 %, Zählwerte 0, Zeiten +10 % (perf.mjs liefert Mediane aus 3 Läufen).
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',');
const [baseDir, curDir] = args.filter((a) => !a.startsWith('--'));
if (!baseDir || !curDir) {
  console.error('Aufruf: node compare.mjs <baselineDir> <aktuellDir> [--only=build,summary]');
  process.exit(2);
}

const problems = [];
const better = [];
const notes = [];
let checked = 0;

/** higher=true: ein kleinerer Wert ist die Verschlechterung. */
function check(label, base, cur, { rel = 0, abs = 0, higher = false } = {}) {
  if (base === undefined) return;
  checked++;
  if (cur === undefined || Number.isNaN(cur)) return problems.push(`${label}: fehlt (Baseline ${base})`);
  const delta = higher ? base - cur : cur - base;
  if (delta > Math.max(Math.abs(base) * rel, abs)) problems.push(`${label}: ${base} -> ${cur}`);
  else if (delta < 0) better.push(`${label}: ${base} -> ${cur}`);
}

const SIZE = { rel: 0.01 };
const sum = (list, f) => list.reduce((a, x) => a + f(x), 0);
const count = (obj) => sum(Object.values(obj || {}), (v) => v);

const rules = {
  build(b, c) {
    check('dist gesamt', b.totalBytes, c.totalBytes, SIZE);
    for (const k of ['js', 'css', 'webp']) for (const m of ['raw', 'gzip']) check(`${k} ${m}`, b[k][m], c[k]?.[m], SIZE);
    for (const m of ['raw', 'gzip']) check(`Hauptchunk ${m}`, b.chunks['assets/index.js']?.[m], c.chunks['assets/index.js']?.[m], SIZE);
    check('favicon', b.favicon, c.favicon, SIZE);
  },

  summary(b, c) {
    for (const [vp, t] of Object.entries(b.totals)) {
      const u = c.totals[vp] || {};
      check(`${vp} gemessene Zustände`, t.states, u.states, { higher: true });
      for (const k of ['critical', 'serious', 'moderate', 'minor', 'small', 'under12']) check(`${vp} ${k}`, t[k], u[k]);
      const rows = (s) => s.rows.filter((r) => r.vp === vp);
      const metrics = {
        'Zustände mit Fehler': (r) => (r.error ? 1 : 0),
        'Dokument-Überlauf': (r) => (r.docOverflow > 0 ? 1 : 0),
        'überlaufende Elemente': (r) => r.overflow?.length || 0,
        'Überlappungen': (r) => r.overlaps?.length || 0,
        'kaputte Bilder': (r) => r.broken || 0,
        'Zustände ohne h1': (r) => (r.h1 === 0 ? 1 : 0),
        'Zustände ohne main': (r) => (r.mains === 0 ? 1 : 0),
      };
      for (const [label, f] of Object.entries(metrics)) check(`${vp} ${label}`, sum(rows(b), f), sum(rows(c), f));
    }
    for (const type of ['error', 'pageerror', 'warning', 'native-dialog']) {
      const states = (s) => sum(Object.entries(s.console || {}).filter(([msg]) => msg.startsWith(type)), ([, n]) => n);
      check(`Konsole ${type}`, states(b), states(c));
    }
  },

  perf(b, c) {
    for (const [profile, base] of Object.entries(b)) {
      const cur = c[profile] || {};
      check(`${profile} Startknopf ms`, base.startbuttonNachMs, cur.startbuttonNachMs, { rel: 0.1 });
      check(`${profile} FCP ms`, base.erstlade.fcp, cur.erstlade?.fcp, { rel: 0.1 });
      check(`${profile} LCP ms`, base.erstlade.lcp, cur.erstlade?.lcp, { rel: 0.1 });
      check(`${profile} CLS`, base.erstlade.cls, cur.erstlade?.cls, { abs: 0.005 });
      check(`${profile} längster Long Task beim Laden ms`, base.erstlade.longMax, cur.erstlade?.longMax, { rel: 0.1, abs: 50 });
      check(`${profile} Long Tasks im Leerlauf`, base.leerlaufKarte10s.longTasks, cur.leerlaufKarte10s?.longTasks);
      check(`${profile} Spin p95 je Frame ms`, base.einSpin.p95FrameMs, cur.einSpin?.p95FrameMs, { rel: 0.1, abs: 2 });
      // "Other" ist vor allem das Favicon: ob es beim Messen schon geladen ist, schwankt (build.json deckt die Größe ab).
      const kB = (s) => (s ? s.kB - (s.byType.Other?.kB || 0) : undefined);
      for (const [key, label] of [['erstlade', 'Erstladung'], ['nachKarte', 'nach Stadtkarte'], ['gesamt', 'mit einem Spin']]) {
        check(`${profile} ${label} kB`, kB(base[key]), kB(cur[key]), SIZE);
        check(`${profile} ${label} Requests`, base[key].requests, cur[key]?.requests);
      }
      const foreign = (p) => (p.gesamt?.fremdHosts || []).filter((h) => !/^(127\.0\.0\.1|localhost)(:|$)/.test(h));
      const added = foreign(cur).filter((h) => !foreign(base).includes(h));
      if (added.length) problems.push(`${profile} neue fremde Hosts: ${added.join(', ')}`);
      check(`${profile} Konsolenmeldungen`, base.konsole.length, cur.konsole?.length);
    }
  },

  static(b, c) {
    const colors = (s) => sum(['hex', 'rgb', 'oklch', 'paletteKlasse', 'weissSchwarzKlasse'], (k) => (s.liveTs.total[k] || 0));
    check('hartcodierte Farben', colors(b), colors(c));
    check('freie Schriftgrößen', b.liveTs.total.arbitraereSchriftgroesse, c.liveTs.total.arbitraereSchriftgroesse);
    check('unerreichbare Dateien', b.dateien.unerreichbar, c.dateien.unerreichbar);
  },

  probes(b, c) {
    for (const k of ['leertasteDreht', 'gesperrtesGebaeudeRueckmeldung']) check(k, Number(b[k]), Number(c[k]), { higher: true });
    check('Fokus nach Screenwechsel auf body', Number(b.fokusNachScreenwechsel === 'body'), Number(c.fokusNachScreenwechsel === 'body'));
    const raw = (s) => sum(Object.values(s.rohtextSymbole), (v) => v.length);
    check('Rohtext-Symbole', raw(b), raw(c));
    const endless = (s) => sum(Object.values(s.endlosBeiReducedMotion), count);
    check('Endlos-Animationen bei reduzierter Bewegung', endless(b), endless(c));
  },

  probes2(b, c) {
    check('CSS KiB', b.css.gebautKB, c.css.gebautKB, SIZE);
    check('Radix-Farbimporte KiB', b.css.radixKB, c.css.radixKB);
    check('native Dialoge', b.nativeDialoge.length, c.nativeDialoge.length);
  },

  keyboard(b, c) {
    const states = Object.keys(b);
    const total = (s, f) => sum(states, (k) => f(s[k] || {}));
    check('Tastatur: gemessene Zustände', states.length, states.filter((k) => c[k]).length, { higher: true });
    check('Tastatur: Zustände mit Fehler', total(b, (e) => Number(!!e.error)), total(c, (e) => Number(!!e.error)));
    // Erfolgs-Toasts (li) kommen und gehen zeitabhängig und lassen den Tab-Rundlauf doppelt zählen:
    // deshalb ohne Toasts und jedes Element je Zustand nur einmal.
    const stops = (f) => (e) => new Set((e.stops || []).filter((s) => s.tag && s.tag !== 'li' && f(s)).map((s) => `${s.tag}|${s.name}`)).size;
    check('Fokus ohne sichtbare Änderung', total(b, stops((s) => !s.visibleChange)), total(c, stops((s) => !s.visibleChange)));
    check('Fokus verdeckt', total(b, stops((s) => s.obscured)), total(c, stops((s) => s.obscured)));
    check('Endlos-Animationen (reduce)', total(b, (e) => e.animationsReducedMotion?.infinite || 0), total(c, (e) => e.animationsReducedMotion?.infinite || 0));
  },

  // Die Simulation ist deterministisch. Abweichungen sind eine Spieländerung, keine automatische Verschlechterung.
  sim(b, c) {
    checked++;
    const cur = new Set(c.split('\n'));
    const gone = b.split('\n').filter((line) => line && !cur.has(line));
    if (gone.length) notes.push(`sim.txt: ${gone.length} Zeilen weichen ab, bitte im PR erklären`);
  },
};

const read = (file) => {
  const text = readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  return file.endsWith('.json') ? JSON.parse(text) : text;
};

for (const [name, rule] of Object.entries(rules)) {
  if (only && !only.includes(name)) continue;
  const file = name === 'sim' ? 'sim.txt' : `${name}.json`;
  const base = path.join(baseDir, file);
  const cur = path.join(curDir, file);
  if (!existsSync(base)) {
    problems.push(`${file}: keine Baseline in ${baseDir}`);
    continue;
  }
  if (!existsSync(cur)) {
    problems.push(`${file}: nicht gemessen`);
    continue;
  }
  try {
    rule(read(base), read(cur));
  } catch (e) {
    problems.push(`${file}: nicht auswertbar (${e.message})`);
  }
}

for (const line of better) console.log(`BESSER   ${line}`);
for (const line of notes) console.log(`HINWEIS  ${line}`);
for (const line of problems) console.log(`SCHLECHTER  ${line}`);
console.log(`${checked} Kennzahlen geprüft, ${problems.length} Regressionen, ${better.length} verbessert`);
process.exit(problems.length || !checked ? 1 : 0);
