// Prüft, dass jeder im Code genannte Asset-Pfad existiert und kein Bild zu groß ist.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const MAX_BYTES = 400 * 1024;
const walk = dir => readdirSync(dir, { withFileTypes: true }).flatMap(e =>
  e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);

const problems = [];
let checked = 0;

for (const file of walk('src').filter(f => /\.(ts|tsx)$/.test(f) && !/\.new\.tsx?$/.test(f))) {
  for (const [, path] of readFileSync(file, 'utf8').matchAll(/['"`](\/?assets\/[^'"`$]+\.(?:png|webp|jpg|svg))['"`]/g)) {
    checked++;
    if (!existsSync(join('public', path))) problems.push(`${file}: fehlt ${path}`);
  }
}

for (const image of walk('public/assets')) {
  const { size } = statSync(image);
  if (size > MAX_BYTES) problems.push(`${image}: ${Math.round(size / 1024)} KB ist größer als ${MAX_BYTES / 1024} KB`);
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${checked} Asset-Pfade vorhanden, alle Bilder unter ${MAX_BYTES / 1024} KB.`);
