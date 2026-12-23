// Pixelvergleich zweier Screenshot-Ordner. Exit 1, wenn ein Zustand fehlt oder über der Grenze liegt.
// node diff-screens.mjs <dirA> <dirB> [--max=0.5] [--out=<ordner für Differenzbilder>]
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

const args = process.argv.slice(2);
const option = (name, fallback) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const [dirA, dirB] = args.filter((a) => !a.startsWith('--'));
if (!dirA || !dirB) {
  console.error('Aufruf: node diff-screens.mjs <dirA> <dirB> [--max=0.5] [--out=<ordner>]');
  process.exit(2);
}
const max = Number(option('max', 0.5));
const out = path.resolve(option('out', path.join(import.meta.dirname, '..', '..', '.audit-out', 'diff')));
mkdirSync(out, { recursive: true });

const list = (d) => readdirSync(d).filter((f) => f.endsWith('.png'));
const names = [...new Set([...list(dirA), ...list(dirB)])].sort();
let failed = 0;

for (const name of names) {
  const [a, b] = [dirA, dirB].map((d) => path.join(d, name));
  if (!existsSync(a) || !existsSync(b)) {
    failed++;
    console.log(`FEHLT  ${name} in ${existsSync(a) ? dirB : dirA}`);
    continue;
  }
  const [imgA, imgB] = [a, b].map((f) => PNG.sync.read(readFileSync(f)));
  if (imgA.width !== imgB.width || imgA.height !== imgB.height) {
    failed++;
    console.log(`GRÖSSE ${name}: ${imgA.width}x${imgA.height} gegen ${imgB.width}x${imgB.height}`);
    continue;
  }
  const { width, height } = imgA;
  const diff = new PNG({ width, height });
  const pixels = pixelmatch(imgA.data, imgB.data, diff.data, width, height, { threshold: 0.1 });
  const percent = (pixels / (width * height)) * 100;
  if (pixels) writeFileSync(path.join(out, name), PNG.sync.write(diff));
  if (percent > max) failed++;
  console.log(`${percent > max ? 'ÜBER ' : 'ok   '}  ${percent.toFixed(2).padStart(6)} %  ${name}`);
}

console.log(`${names.length} Zustände verglichen, ${failed} über ${max} % oder unvergleichbar`);
process.exit(failed || !names.length ? 1 : 0);
