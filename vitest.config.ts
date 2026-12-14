import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config';

// Übernimmt Alias und Plugins aus vite.config.ts. Die Browser-Tests in e2e/ laufen über Playwright.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      include: ['src/**/*.test.{ts,tsx}'],
      setupFiles: ['src/test/setup.ts'],
      restoreMocks: true,
      // Ab Node 25 verdeckt das eingebaute (leere) localStorage sonst das von jsdom.
      execArgv: ['--no-experimental-webstorage'],
    },
  }),
);
