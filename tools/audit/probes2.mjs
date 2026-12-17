// Fokusbild eines Gebäudes, Shop-Kaufwege (native Dialoge) und CSS-Anteile. node probes2.mjs (braucht einen Build in <repo>/dist)
import { readFileSync, statSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { AUDIT, REPO, SHOTS, STATES, VIEWPORTS, withBrowser, openPage, wait } from './lib.mjs';

const step = (prefix) => STATES.find((s) => s[0].startsWith(prefix))[2];
const out = {};
await withBrowser(VIEWPORTS.d1440, async (context) => {
  let log = [];
  let p = await openPage(context, { save: 'mid', log });
  await step('11-')(p);
  await p.keyboard.press('Escape');
  // Seit Schritt 24 liegt "Mehr" als letzter Knopf der Kopfleiste direkt vor den Gebäuden.
  await p.locator('button[aria-label="Mehr"]').focus();
  for (let i = 0; i < 2; i++) await p.keyboard.press('Tab'); // Sapphire Room, Royal Palace
  await p.keyboard.press('Shift+Tab');
  await wait(400);
  await p.screenshot({ path: path.join(SHOTS, '18-karte-gebaeude-fokus__d1440.png') });
  out.gebaeudeFokus = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return { name: document.activeElement.getAttribute('aria-label'), outline: `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}` }; });
  await p.close();

  log = [];
  p = await openPage(context, { save: 'mid', log });
  await step('52-')(p);
  await p.getByRole('button', { name: /0,99/ }).click();
  await wait(500);
  await p.close();
  p = await openPage(context, { save: 'mid', log });
  await step('60-')(p);
  await p.getByRole('button', { name: 'Fortschritt zurücksetzen' }).click();
  await wait(500);
  out.nativeDialoge = log.filter((l) => l.startsWith('native'));
  await p.close();
});
const css = path.join(REPO, 'dist', 'assets');
const cssBytes = readdirSync(css).filter((f) => f.endsWith('.css')).reduce((a, f) => a + statSync(path.join(css, f)).size, 0);
const theme = readFileSync(path.join(REPO, 'src', 'styles', 'theme.css'), 'utf8');
const radix = [...theme.matchAll(/@import '(@radix-ui\/colors\/[^']+)'/g)].map((m) => statSync(path.join(REPO, 'node_modules', m[1])).size);
out.css = { gebautKB: Math.round(cssBytes / 1024), radixImporte: radix.length, radixKB: Math.round(radix.reduce((a, b) => a + b, 0) / 1024) };
writeFileSync(path.join(AUDIT, 'probes2.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
