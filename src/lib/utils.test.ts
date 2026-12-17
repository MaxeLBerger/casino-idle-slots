import { describe, expect, it, vi } from 'vitest';
import { formatHudNumber, formatNumber, getAssetPath } from '@/lib/utils';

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

describe('formatHudNumber', () => {
  it('zeigt bis 99.999 den vollen Wert', () => {
    expect(formatHudNumber(59_740)).toBe('59.740');
    expect(formatHudNumber(99_999)).toBe('99.999');
    expect(formatHudNumber(197.8)).toBe('197');
    expect(formatHudNumber(1.56)).toBe('1,5');
    expect(formatHudNumber(0)).toBe('0');
  });

  it('kürzt darüber auf höchstens drei Ziffern und rundet ab', () => {
    expect(formatHudNumber(100_000)).toBe('100K');
    expect(formatHudNumber(1_230_000)).toBe('1,23 Mio.');
    expect(formatHudNumber(12_345_678)).toBe('12,3 Mio.');
    expect(formatHudNumber(999_999_999)).toBe('999 Mio.');
    expect(formatHudNumber(1.2e12)).toBe('1,20 Bio.');
  });

  it('bleibt auch bei Maximalwerten höchstens neun Zeichen lang', () => {
    for (const value of [99_999, 999_999, 9_999_999, 99_999_999, 999_999_999, 99_999_999_999]) {
      expect(formatHudNumber(value).length).toBeLessThanOrEqual(9);
    }
  });
});

describe('formatNumber', () => {
  it('kürzt große Zahlen mit deutschem Dezimalkomma', () => {
    expect(formatNumber(999)).toBe('999');
    expect(formatNumber(1500)).toBe('1,5K');
    expect(formatNumber(2_500_000)).toBe('2,50 Mio.');
  });
});
