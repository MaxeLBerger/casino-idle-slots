// Gezielte Funktionsproben (390x844). node probes.mjs -> .audit-out/probes.json
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { AUDIT, BASE, SHOTS, STATES, VIEWPORTS, withBrowser, openPage, wait, settleSaves } from './lib.mjs';

const step = (prefix) => STATES.find((s) => s[0].startsWith(prefix))[2];
const out = {};
await withBrowser(VIEWPORTS.d1440, async (context) => {
  await settleSaves(context);

  let p = await openPage(context, { save: 'mid' });
  await step('20-')(p);
  await p.evaluate(() => document.activeElement?.blur());
  await p.keyboard.press('Space');
  await wait(250);
  out.leertasteDreht = (await p.locator('.win-meter').innerText()).includes('drehen');
  await wait(5000);
  // Fokus nach Tastatur-Spin und nach Zurück
  await p.getByRole('button', { name: /^Drehen/ }).focus();
  await p.keyboard.press('Enter');
  await wait(4500);
  out.fokusNachSpin = await p.evaluate(() => document.activeElement.textContent?.trim().slice(0, 20) || document.activeElement.tagName);
  await p.close();

  p = await openPage(context, { save: 'mid' });
  await step('11-')(p);
  await p.locator('button[aria-label="Personalhaus"]').focus();
  await p.keyboard.press('Enter');
  await wait(900);
  out.fokusNachScreenwechsel = await p.evaluate(() => (document.activeElement === document.body ? 'body' : document.activeElement.textContent.trim().slice(0, 30)));
  out.titel = await p.title();
  await p.close();

  // Gesperrtes Gebäude antippen: gibt es Rückmeldung?
  p = await openPage(context, { save: 'mid' });
  await step('11-')(p);
  const before = await p.evaluate(() => document.body.innerText.replace(/[\d.,]+(K| Mio\.)?/g, '#'));
  await p.locator('button[aria-label^="Royal Palace"]').click({ force: true });
  await wait(700);
  out.gesperrtesGebaeudeRueckmeldung = before !== (await p.evaluate(() => document.body.innerText.replace(/[\d.,]+(K| Mio\.)?/g, '#')));
  await p.close();

  // Automatenwechsel: Symbole ohne Asset (roher Schlüssel als Text)
  out.rohtextSymbole = {};
  for (const n of ['20-', '25-', '26-', '27-', '28-', '29-']) {
    p = await openPage(context, { save: 'rich' });
    await step(n)(p);
    out.rohtextSymbole[n] = await p.locator('.reel-window span').allInnerTexts();
    await p.close();
  }

  // Reduced motion: welche Endlos-Animationen laufen weiter
  out.endlosBeiReducedMotion = {};
  for (const n of ['05-', '11-', '20-']) {
    p = await openPage(context, { save: n === '05-' ? 'none' : 'mid' });
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await step(n)(p);
    out.endlosBeiReducedMotion[n] = await p.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity)
      .reduce((acc, a) => { const k = a.animationName || 'waapi'; acc[k] = (acc[k] || 0) + 1; return acc; }, {}));
    await p.close();
  }

  // Asset-Fehlerzustand: alle Gebäudebilder blockiert
  p = await context.newPage();
  await p.route('**/assets/buildings/cutout/**', (r) => r.abort());
  await p.addInitScript(() => localStorage.setItem('casino-idle-slots:v1', JSON.stringify({ version: 1, savedAt: Date.now() + 120e3, state: { hasCompletedOnboarding: true, lifetimeSpins: 3 } })));
  await p.goto(BASE);
  await step('11-')(p);
  await p.screenshot({ path: path.join(SHOTS, '17-karte-ohne-bilder__d1440.png') });
  await p.close();

  // Theme-Werte, wie sie im Browser ankommen
  p = await openPage(context, { save: 'mid' });
  out.tokens = await p.evaluate(() => Object.fromEntries(['--background', '--primary', '--accent', '--card', '--radius', '--radius-lg', '--radius-2xl'].map((k) => [k, getComputedStyle(document.documentElement).getPropertyValue(k).trim()])));
  await p.close();
});
writeFileSync(path.join(AUDIT, 'probes.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
