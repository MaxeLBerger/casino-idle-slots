// Browser mit Wegwerf-Profil unter dem Temp-Ordner. Aufgeräumt wird per Profilname, nie per PID:
// Edge startet sich unter Windows selbst neu, die gestartete Prozess-ID ist dann wertlos.
import { test as base, chromium, expect, type Page } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const PREFIX = 'cis-e2e-';
const live = new Set<string>();

function removeProfile(name: string) {
  try {
    if (process.platform === 'win32') {
      const script = `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*${name}*' -and $_.Name -match 'msedge|chrome|headless' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`;
      execFileSync('powershell', ['-NoProfile', '-Command', script], { stdio: 'ignore' });
    } else {
      execFileSync('pkill', ['-9', '-f', name], { stdio: 'ignore' });
    }
  } catch {
    /* nichts zu beenden */
  }
  try {
    rmSync(path.join(tmpdir(), name), { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
    rmSync(path.join(tmpdir(), `${name}.lock`), { force: true });
  } catch {
    /* sammelt der nächste Lauf ein */
  }
}

/** Profile früherer Läufe einsammeln, deren Prozess nicht mehr lebt (harter Abbruch). */
function reapStale() {
  for (const file of readdirSync(tmpdir())) {
    if (!file.startsWith(PREFIX) || !file.endsWith('.lock')) continue;
    try {
      process.kill(Number(readFileSync(path.join(tmpdir(), file), 'utf8')), 0);
    } catch {
      removeProfile(file.slice(0, -'.lock'.length));
    }
  }
}

const removeAll = () => {
  for (const name of live) removeProfile(name);
  live.clear();
};
process.once('exit', removeAll);
for (const signal of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'uncaughtException']) {
  process.once(signal, () => {
    removeAll();
    process.exit(1);
  });
}

export const test = base.extend<{ problems: string[] }>({
  context: async ({ channel, headless, viewport, baseURL }, provide, testInfo) => {
    reapStale();
    const name = `${PREFIX}${process.pid}-${testInfo.workerIndex}-${Date.now()}`;
    writeFileSync(path.join(tmpdir(), `${name}.lock`), String(process.pid));
    live.add(name);
    const context = await chromium.launchPersistentContext(path.join(tmpdir(), name), {
      channel,
      headless,
      viewport,
      baseURL,
    });
    try {
      await provide(context);
    } finally {
      await context.close().catch(() => {});
      removeProfile(name);
      live.delete(name);
    }
  },

  // Läuft in jedem Test mit: Assets und Skripte müssen unter dem Basispfad liegen und wirklich
  // ankommen, und die Seite darf keine Fehler werfen.
  problems: [
    async ({ page, baseURL }, provide) => {
      const problems: string[] = [];
      const base = new URL(baseURL!);

      // Alles kommt vom eigenen Server (Schriften sind selbst gehostet), sonst schlägt der Lauf an.
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.protocol.startsWith('http') && url.origin !== base.origin) {
          problems.push(`fremder Server: ${url.host}`);
        }
      });

      page.on('response', (response) => {
        const url = new URL(response.url());
        if (url.origin !== base.origin) return;
        const where = `${response.status()} ${url.pathname}`;
        if (!url.pathname.startsWith(base.pathname)) problems.push(`außerhalb des Basispfads: ${where}`);
        if (response.status() >= 400) problems.push(`Fehlerstatus: ${where}`);
        // vite preview liefert für fehlende Dateien die index.html mit Status 200.
        const type = response.request().resourceType();
        const html = response.headers()['content-type']?.startsWith('text/html');
        if (html && ['image', 'script', 'stylesheet', 'font', 'media'].includes(type)) {
          problems.push(`Datei fehlt (HTML statt ${type}): ${where}`);
        }
      });
      page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(`console: ${message.text()}`);
      });

      await provide(problems);
      expect(problems, 'Ladefehler oder Fehler in der Seite').toEqual([]);
    },
    { auto: true },
  ],
});

/** Haus in der Stadt antippen und über den Knopf der Infokarte betreten. */
export async function enterBuilding(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).click();
  await page.getByRole('region', { name, exact: true }).locator('button').last().click();
}

export { expect };
