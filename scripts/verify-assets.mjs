// Prüft, dass jeder im Code genannte Asset-Pfad existiert und kein Bild zu groß ist.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { basename, join } from 'node:path';

const MAX_BYTES = 400 * 1024;
// Favicon und Homescreen-Icon lädt der Browser zusätzlich zum Spiel.
const MAX_ICON_BYTES = 60 * 1024;
const ICON = /^(favicon|apple-touch-icon).*\.(png|ico|svg|webp)$/;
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

for (const image of walk('public')) {
  const { size } = statSync(image);
  const max = ICON.test(basename(image)) ? MAX_ICON_BYTES : MAX_BYTES;
  if (size > max) problems.push(`${image}: ${Math.round(size / 1024)} KB ist größer als ${max / 1024} KB`);
}

for (const [, path] of readFileSync('index.html', 'utf8').matchAll(/href="\/([^"/][^"]*\.(?:png|ico|svg|webp))"/g)) {
  checked++;
  if (!existsSync(join('public', path))) problems.push(`index.html: fehlt ${path}`);
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${checked} Asset-Pfade vorhanden, alle Bilder unter ${MAX_BYTES / 1024} KB (Icons unter ${MAX_ICON_BYTES / 1024} KB).`);
