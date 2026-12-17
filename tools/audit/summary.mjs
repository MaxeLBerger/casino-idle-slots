// Fasst .audit-out/metrics.json zusammen (Baseline). node summary.mjs  -> .audit-out/summary.json + Konsole
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { AUDIT } from './lib.mjs';

const m = JSON.parse(readFileSync(path.join(AUDIT, 'metrics.json'), 'utf8'));
const rows = [], rules = {}, consoleMsgs = {}, totals = {};
for (const [key, v] of Object.entries(m)) {
  const [name, vp] = key.split('__');
  if (v.error) { rows.push({ name, vp, error: v.error }); continue; }
  const imp = { critical: 0, serious: 0, moderate: 0, minor: 0 };
  for (const x of v.violations) {
    imp[x.impact] += x.nodes;
    const r = (rules[x.id] ||= { impact: x.impact, states: new Set(), nodes: {}, sample: x.sample[0] });
    r.states.add(name); r.nodes[vp] = (r.nodes[vp] || 0) + x.nodes;
  }
  const t = (totals[vp] ||= { states: 0, critical: 0, serious: 0, moderate: 0, minor: 0, targets: 0, small: 0, under12: 0, text: 0 });
  t.states++; for (const k of Object.keys(imp)) t[k] += imp[k];
  t.targets += v.targets; t.small += v.smallTargets.length; t.under12 += v.under12; t.text += v.textNodes;
  rows.push({ name, vp, ...imp, rules: v.violations.map((x) => `${x.id}:${x.nodes}`).join(' '), targets: v.targets, small: v.smallTargets.length, under12: v.under12, minFont: v.minFont, docOverflow: v.docOverflow, hscroll: v.hscroll, overflow: v.overflow, overlaps: v.overlaps, truncated: v.truncated, h1: v.h1.length, mains: v.mains, broken: v.broken.length });
  for (const c of v.console) (consoleMsgs[c] ||= new Set()).add(name);
}
const smallNames = {};
for (const [key, v] of Object.entries(m)) if (key.endsWith('__m390')) for (const t of v.smallTargets || []) {
  const k = `${t.name} (${t.w}x${t.h})`.replace(/\d+[,.]?\d*K/g, 'nK');
  (smallNames[k] ||= new Set()).add(key.split('__')[0]);
}
const out = {
  totals, rows,
  rules: Object.fromEntries(Object.entries(rules).map(([k, r]) => [k, { ...r, states: [...r.states] }])),
  console: Object.fromEntries(Object.entries(consoleMsgs).map(([k, s]) => [k, s.size])),
  smallTargets: Object.entries(smallNames).map(([k, s]) => [k, s.size]).sort((a, b) => b[1] - a[1]),
};
writeFileSync(path.join(AUDIT, 'summary.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(totals));
for (const [k, r] of Object.entries(out.rules)) console.log('REGEL', k, r.impact, r.states.length, JSON.stringify(r.nodes), r.sample?.t, '|', r.sample?.m?.slice(0, 130));
console.log('name vp crit ser mod min | ziele klein | <12px');
for (const r of rows) if (r.vp === 'm390') console.log(r.name, r.critical, r.serious, r.moderate, r.minor, '|', r.targets, r.small, '|', r.under12, r.error || '');
for (const r of rows) if (r.docOverflow > 0 || r.overflow?.length || r.hscroll?.length || r.overlaps?.length) console.log('OVF', r.name, r.vp, r.docOverflow, JSON.stringify(r.overflow?.slice(0, 3)), JSON.stringify(r.hscroll?.slice(0, 3)), JSON.stringify(r.overlaps));
console.log('KONSOLE', JSON.stringify(out.console, null, 1));
console.log('KLEIN', JSON.stringify(out.smallTargets.slice(0, 45)));
