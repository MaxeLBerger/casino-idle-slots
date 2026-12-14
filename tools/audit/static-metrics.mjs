// Statische Kennzahlen: Import-Graph ab main.tsx, hartcodierte Farben, Token-Nutzung.
// node static-metrics.mjs [repo-pfad]   Ergebnis: .audit-out/static.json
// Testdateien (*.test.*, src/test/) zählen nicht mit, sonst wären sie "unerreichbarer Code".
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { AUDIT, REPO } from './lib.mjs';

const repo = path.resolve(process.argv[2] || REPO);
const src = path.join(repo, 'src');
const walk = (d) => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const all = walk(src).filter((f) => /\.(tsx?|css)$/.test(f) && !/\.(test|spec)\.tsx?$|[\\/]src[\\/]test[\\/]/.test(f));

const resolve = (from, spec) => {
  const base = spec.startsWith('@/') ? path.join(src, spec.slice(2)) : spec.startsWith('.') ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  return [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')].find((c) => existsSync(c) && statSync(c).isFile()) || null;
};
const live = new Set();
const queue = [path.join(src, 'main.tsx')];
while (queue.length) {
  const f = queue.pop();
  if (live.has(f)) continue;
  live.add(f);
  const code = readFileSync(f, 'utf8');
  const re = /(?:^\s*import\s+(?!type\b)[^'"]*?from\s*|^\s*export\s+(?!type\b)[^'"]*?from\s*|^\s*@?import\s*|import\()\s*['"]([^'"]+)['"]/gm;
  for (const m of code.matchAll(re)) { const r = resolve(f, m[1]); if (r) queue.push(r); }
}

const palette = 'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const prefix = 'text|bg|border|ring|from|via|to|shadow|fill|stroke|outline|decoration|drop-shadow';
const patterns = {
  hex: /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g,
  rgb: /rgba?\(/g,
  oklch: /oklch\(/g,
  paletteKlasse: new RegExp(`\\b(?:${prefix})-(?:${palette})-\\d{2,3}(?:/\\d+)?\\b`, 'g'),
  weissSchwarzKlasse: new RegExp(`\\b(?:${prefix})-(?:white|black)(?:/\\d+)?\\b`, 'g'),
  tokenKlasse: new RegExp(`\\b(?:${prefix})-(?:background|foreground|card|popover|primary|secondary|muted|accent|destructive|border|input|ring)(?:-foreground)?(?:/\\d+)?(?![\\w-])`, 'g'),
  arbitraereSchriftgroesse: /text-\[\d+px\]/g,
};
const count = (files) => {
  const total = {}, perFile = {};
  for (const f of files) {
    const code = readFileSync(f, 'utf8');
    for (const [k, re] of Object.entries(patterns)) {
      const n = (code.match(re) || []).length;
      total[k] = (total[k] || 0) + n;
      if (n) (perFile[path.relative(src, f)] ||= {})[k] = n;
    }
  }
  return { total, perFile };
};
const liveFiles = all.filter((f) => live.has(f));
const ui = liveFiles.filter((f) => /\.tsx?$/.test(f) && !f.includes(`components${path.sep}ui`));
const css = liveFiles.filter((f) => f.endsWith('.css'));
const dead = all.filter((f) => !live.has(f) && !f.endsWith('.d.ts') && !f.includes(`${path.sep}types`));
const out = {
  liveTs: count(ui), liveCss: count(css),
  dateien: { alle: all.length, erreichbar: liveFiles.length, unerreichbar: dead.length, unerreichbarZeilen: dead.reduce((a, f) => a + readFileSync(f, 'utf8').split('\n').length, 0), liste: dead.map((f) => path.relative(src, f)) },
};
writeFileSync(path.join(AUDIT, 'static.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ liveTs: out.liveTs.total, liveCss: out.liveCss.total, dateien: { ...out.dateien, liste: out.dateien.liste.join(', ') } }, null, 1));
const top = Object.entries(out.liveTs.perFile).map(([f, v]) => [f, (v.hex || 0) + (v.rgb || 0) + (v.paletteKlasse || 0), v]).sort((a, b) => b[1] - a[1]).slice(0, 14);
for (const [f, n, v] of top) console.log(n, f, JSON.stringify(v));
