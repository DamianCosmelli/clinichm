import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Con `globals: false` Testing Library no registra su auto-cleanup: sin esto el DOM
// de una prueba se filtra a la siguiente y las consultas encuentran duplicados.
afterEach(() => {
  cleanup();
});
