// Größen eines Vite-Builds als JSON auf stdout (nur Node, keine Abhängigkeiten).
// node measure-build.mjs [dist-Pfad] > .audit-out/build.json
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = path.resolve(process.argv[2] || path.join(import.meta.dirname, '..', '..', 'dist'));
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(root).map((f) => {
  const b = readFileSync(f);
  return { file: path.relative(root, f).replaceAll('\\', '/'), raw: b.length, gzip: zlib.gzipSync(b, { level: 9 }).length };
});

const sum = (list) => list.reduce((a, f) => ({ n: a.n + 1, raw: a.raw + f.raw, gzip: a.gzip + f.gzip }), { n: 0, raw: 0, gzip: 0 });
const ofType = (ext) => sum(files.filter((f) => path.extname(f.file) === ext));
// Der Inhalts-Hash im Dateinamen ändert sich bei jedem Build und wird entfernt.
const chunkName = (f) => f.file.replace(/-[\w-]{8}(?=\.(js|css)$)/, '');
// Heißen zwei Chunks ohne Hash gleich (index.js), zählt der größere: er steht hinten und gewinnt.
const byNameThenSize = (a, b) => chunkName(a).localeCompare(chunkName(b)) || a.raw - b.raw;

console.log(JSON.stringify({
  files: files.length,
  totalBytes: sum(files).raw,
  js: ofType('.js'),
  css: ofType('.css'),
  webp: ofType('.webp'),
  favicon: files.find((f) => f.file === 'favicon.png')?.raw ?? 0,
  chunks: Object.fromEntries(files.filter((f) => /\.(js|css|html)$/.test(f.file)).sort(byNameThenSize).map((f) => [chunkName(f), { raw: f.raw, gzip: f.gzip }])),
  largest: [...files].sort((a, b) => b.raw - a.raw).slice(0, 10).map((f) => ({ file: chunkName(f), raw: f.raw })),
}, null, 1));
