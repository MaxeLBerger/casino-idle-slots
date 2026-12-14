import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Ohne Vitest-Globals räumt Testing Library nicht von selbst auf.
afterEach(() => {
  cleanup();
  localStorage.clear();
});
