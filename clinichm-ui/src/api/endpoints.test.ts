import { describe, expect, it } from 'vitest';
import config from './config';
import { ENDPOINTS } from './endpoints';

describe('ENDPOINTS', () => {
  it('resolves endpoints against the current origin when the base is relative', () => {
    expect(config.apiBaseUrl).toBe('/');
    expect(ENDPOINTS.MEDICOS).toBe(`${window.location.origin}/api/Medicos`);
    expect(ENDPOINTS.USUARIO_CONSULTAR_PASS).toBe(
      `${window.location.origin}/api/Usuario/consultarpass`,
    );
  });
});
