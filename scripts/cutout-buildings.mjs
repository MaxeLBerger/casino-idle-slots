/**
 * Stellt die Gebäude-PNGs frei.
 *
 * Verfahren: Flood-Fill vom Bildrand über alle Pixel, die dem gemessenen
 * Hintergrundton nahe genug sind. Nur dieser zusammenhängende Randbereich wird
 * transparent — dunkle Pixel INNERHALB des Gebäudes (Fenster, Schatten) bleiben
 * deckend, was ein reiner Farb-Key zu Löchern gemacht hätte.
 *
 * Innerhalb des Randbereichs bekommt jeder Pixel eine weiche Alpha nach seinem
 * Farbabstand zum Hintergrund, damit der Neon-Schein der Sockelplatte ausläuft
 * statt hart abgeschnitten zu werden.
 *
 * Originale werden nicht angefasst — Ausgabe geht nach buildings/cutout/.
 */
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { WebSocket } from 'ws';

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9336;
const SRC_ORIGIN = 'http://localhost:5173';
const OUT_DIR = 'G:/Repositories/casinoidleslots/public/assets/buildings/cutout';

const FILES = [
  'classic', 'event_plaza', 'vip_lounge', 'boutique', 'worker_hq',
  'sapphire', 'royal', 'dragon', 'celestial', 'emerald',
];

mkdirSync(OUT_DIR, { recursive: true });

const chrome = spawn(CHROME, [
  `--remote-debugging-port=${PORT}`,
  '--user-data-dir=G:/temp/claude/G--Repositories-casinoidleslots/ad211921-e861-47d5-ae01-bda96f1ecd3d/scratchpad/cp3',
  '--headless=new', '--no-first-run', 'about:blank',
], { stdio: 'ignore' });

const sleep = ms => new Promise(r => setTimeout(r, ms));

let page;
for (let i = 0; i < 40; i++) {
  try {
    const l = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    page = l.find(t => t.type === 'page');
    if (page) break;
  } catch { /* noch nicht bereit */ }
  await sleep(250);
}

const ws = new WebSocket(page.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 2 ** 29 });
await new Promise(r => ws.on('open', r));
let id = 0; const pend = new Map();
ws.on('message', raw => {
  const m = JSON.parse(raw.toString());
  if (m.id && pend.has(m.id)) {
    const { res, rej } = pend.get(m.id); pend.delete(m.id);
    m.error ? rej(new Error(m.error.message)) : res(m.result);
  }
});
const send = (method, params = {}) => new Promise((res, rej) => {
  const i = ++id; pend.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method, params }));
});
const evaluate = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + (r.exceptionDetails.exception?.description || ''));
  return r.result.value;
};

await send('Page.enable');
await send('Runtime.enable');
await send('Page.navigate', { url: SRC_ORIGIN });
await sleep(3000);

// Der Algorithmus läuft in der Seite, weil dort Canvas + same-origin verfügbar sind.
const ALGO = `
// Pro-Asset-Schwellen. Celestial ist das einzige Hochformat und hat den
// hellsten, zusätzlich vignettierten Hintergrund — ein Wert für alle lässt
// dort den Kasten stehen.
window.__T = { celestial: { T1: 62, EDGE_T: 15 } };

window.__cutout = async (name) => {
  const img = new Image();
  img.src = '/assets/buildings/building_' + name + '.png';
  await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('load ' + name)); });

  const w = img.naturalWidth, h = img.naturalHeight;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const id = ctx.getImageData(0, 0, w, h);
  const p = id.data;

  // Hintergrundton aus den vier Ecken mitteln
  const corners = [[1,1],[w-2,1],[1,h-2],[w-2,h-2]];
  let br=0,bg=0,bb=0;
  for (const [x,y] of corners) { const i=(y*w+x)*4; br+=p[i]; bg+=p[i+1]; bb+=p[i+2]; }
  br/=4; bg/=4; bb/=4;

  const dist = i => Math.sqrt((p[i]-br)**2 + (p[i+1]-bg)**2 + (p[i+2]-bb)**2);

  const over = window.__T[name] || {};
  const T0 = over.T0 ?? 14;      // darunter: sicher Hintergrund
  const T1 = over.T1 ?? 34;      // darüber: sicher Motiv
  const EDGE_T = over.EDGE_T ?? 9; // Kantenstärke, ab der der Fill stoppt

  // Luminanz + Sobel-Kantenkarte.
  // Farbabstand allein genügt nicht: dunkle Gebäudewände liegen teils näher am
  // Hintergrund als der Schwellwert, wodurch der Fill durch die Wand lief und
  // das Gebäude aushöhlte. Die Silhouette ist aber immer eine harte Kante —
  // daran bricht der Fill jetzt ab.
  const lum = new Float32Array(w*h);
  for (let i = 0, px = 0; i < p.length; i += 4, px++) {
    lum[px] = 0.299*p[i] + 0.587*p[i+1] + 0.114*p[i+2];
  }
  const edge = new Float32Array(w*h);
  for (let y = 1; y < h-1; y++) {
    for (let x = 1; x < w-1; x++) {
      const o = y*w + x;
      const gx = -lum[o-w-1] - 2*lum[o-1] - lum[o+w-1] + lum[o-w+1] + 2*lum[o+1] + lum[o+w+1];
      const gy = -lum[o-w-1] - 2*lum[o-w] - lum[o-w+1] + lum[o+w-1] + 2*lum[o+w] + lum[o+w+1];
      edge[o] = Math.sqrt(gx*gx + gy*gy) / 4;
    }
  }

  // Flood-Fill vom Rand, begrenzt durch Farbabstand UND Kanten
  const inRegion = new Uint8Array(w*h);
  const stack = [];
  for (let x = 0; x < w; x++) { stack.push(x, 0); stack.push(x, h-1); }
  for (let y = 0; y < h; y++) { stack.push(0, y); stack.push(w-1, y); }

  while (stack.length) {
    const y = stack.pop(), x = stack.pop();
    if (x < 0 || y < 0 || x >= w || y >= h) continue;
    const idx = y*w + x;
    if (inRegion[idx]) continue;
    if (dist(idx*4) > T1) continue;
    if (edge[idx] > EDGE_T) continue;
    inRegion[idx] = 1;
    stack.push(x+1, y); stack.push(x-1, y); stack.push(x, y+1); stack.push(x, y-1);
  }

  // Weiche Alpha im Randbereich, alles andere bleibt deckend
  let cleared = 0, softened = 0;
  for (let i = 0, px = 0; i < p.length; i += 4, px++) {
    if (!inRegion[px]) continue;
    const d = dist(i);
    let a;
    if (d <= T0) a = 0;
    else if (d >= T1) a = 255;
    else a = Math.round(255 * ((d - T0) / (T1 - T0)));
    p[i+3] = a;
    if (a === 0) cleared++; else softened++;
  }

  ctx.putImageData(id, 0, 0);

  // Auf Zielgröße herunterskalieren. Die Quellen sind 1024 px breit, auf der
  // Karte werden sie mit rund 130 px dargestellt — 512 px reichen auch für
  // hochauflösende Displays und sparen ein Vielfaches an Übertragung.
  const MAX = 512;
  const scale = Math.min(1, MAX / Math.max(w, h));
  const tw = Math.round(w * scale), th = Math.round(h * scale);
  const out = document.createElement('canvas');
  out.width = tw; out.height = th;
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(c, 0, 0, tw, th);

  const total = w*h;
  return {
    name, w: tw, h: th,
    bg: [Math.round(br), Math.round(bg), Math.round(bb)],
    transparentPct: +(100*cleared/total).toFixed(1),
    featheredPct: +(100*softened/total).toFixed(2),
    dataUrl: out.toDataURL('image/png'),
  };
};
'ok'
`;
await evaluate(ALGO);

const report = [];
for (const name of FILES) {
  try {
    const r = await evaluate(`window.__cutout(${JSON.stringify(name)})`);
    const b64 = r.dataUrl.split(',')[1];
    writeFileSync(`${OUT_DIR}/building_${name}.png`, Buffer.from(b64, 'base64'));
    report.push({ ...r, dataUrl: undefined, status: 'ok' });
    console.log(`  ok    building_${name}.png  ${r.w}x${r.h}  bg=rgb(${r.bg})  transparent=${r.transparentPct}%  Kantensaum=${r.featheredPct}%`);
  } catch (e) {
    // Batch-Resilienz: ein kaputtes Asset darf den Lauf nicht abbrechen
    report.push({ name, status: 'skipped', reason: e.message });
    console.log(`  SKIP  building_${name}.png  -> ${e.message}`);
  }
}

const ok = report.filter(r => r.status === 'ok').length;
console.log(`\nFertig: ${ok}/${FILES.length} freigestellt, ${FILES.length - ok} übersprungen`);

ws.close();
chrome.kill();
process.exit(0);
