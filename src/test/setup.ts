import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Ohne Vitest-Globals räumt Testing Library nicht von selbst auf.
afterEach(async () => {
  cleanup();
  localStorage.clear();
  // Erst hier laden: ein Import oben liefe vor den vi.mock-Aufrufen der Testdatei und hielte das echte sonner fest.
  (await import('@/lib/notify')).resetNotices();
});
