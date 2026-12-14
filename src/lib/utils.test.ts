import { describe, expect, it, vi } from 'vitest';
import { formatNumber, getAssetPath } from '@/lib/utils';

describe('getAssetPath', () => {
  it('setzt den Basispfad vor Asset-Pfade', () => {
    vi.stubEnv('BASE_URL', '/casino-idle-slots/');
    expect(getAssetPath('/assets/buildings/map_background.webp')).toBe(
      '/casino-idle-slots/assets/buildings/map_background.webp',
    );
    vi.unstubAllEnvs();
  });

  it('lässt absolute URLs und data-URLs unverändert', () => {
    expect(getAssetPath('https://example.test/a.webp')).toBe('https://example.test/a.webp');
    expect(getAssetPath('data:image/png;base64,AA==')).toBe('data:image/png;base64,AA==');
  });
});

describe('formatNumber', () => {
  it('kürzt große Zahlen mit deutschem Dezimalkomma', () => {
    expect(formatNumber(999)).toBe('999');
    expect(formatNumber(1500)).toBe('1,5K');
    expect(formatNumber(2_500_000)).toBe('2,50 Mio.');
  });
});
