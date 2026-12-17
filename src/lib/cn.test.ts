import { describe, expect, it } from 'vitest';
import { cn } from '@/lib/utils';

describe('cn mit eigenen Tokens', () => {
  it('behält Schriftstufe und Textfarbe nebeneinander', () => {
    expect(cn('text-gold-300 text-2xs')).toBe('text-gold-300 text-2xs');
    expect(cn('text-1xs text-snow/60')).toBe('text-1xs text-snow/60');
  });

  it('ersetzt eine Schriftstufe durch eine spätere', () => {
    expect(cn('text-sm text-2xs')).toBe('text-2xs');
  });

  it('ersetzt Schatten und Glühen gleicher Art', () => {
    expect(cn('shadow-xs shadow-glow-gold')).toBe('shadow-glow-gold');
    expect(cn('drop-shadow-glow-ink drop-shadow-glow-gold-md')).toBe('drop-shadow-glow-gold-md');
  });
});
