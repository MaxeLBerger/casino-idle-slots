import { defineConfig } from '@playwright/test';

// Smoke-Test gegen den Produktions-Build unter dem echten Basispfad (vite preview).
const port = Number(process.env.E2E_PORT ?? 4317);
const baseURL = `http://127.0.0.1:${port}/casino-idle-slots/`;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  workers: 2,
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL,
    // CI nimmt das mitgelieferte Chromium, lokal unter Windows reicht das installierte Edge.
    channel: process.env.CI || process.platform !== 'win32' ? undefined : 'msedge',
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    command: `npx vite build && npx vite preview --port ${port} --strictPort --host 127.0.0.1`,
    url: baseURL,
    // Nie einen fremden Server mitbenutzen: getestet wird immer der eigene, frische Build.
    reuseExistingServer: false,
    timeout: 180_000,
    // Demo-Modus erzwingen, damit eine lokale .env nie ein echtes Backend anspricht.
    env: { NODE_ENV: 'production', VITE_ENABLE_DEMO_MODE: 'true' },
  },
});
