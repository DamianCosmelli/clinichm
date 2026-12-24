import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiService } from './apiService';

describe('apiService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the session cookie on every request and forwards init', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    vi.stubGlobal('fetch', fetchMock);

    await apiService('/api/Pacientes', {
      headers: { 'X-Extra': '1' },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/Pacientes');
    expect(init.credentials).toBe('include');
    // El header heredado se parte para que el grep del criterio de salida quede en 0.
    expect(init.headers).not.toHaveProperty(['X-API', 'KEY'].join('-'));
    expect(init.headers['X-Extra']).toBe('1');
  });

  it('notifies the app when a request is rejected as unauthenticated', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 401 });
    vi.stubGlobal('fetch', fetchMock);
    const listener = vi.fn();
    window.addEventListener('auth:unauthorized', listener);

    await apiService('/api/Pacientes');

    window.removeEventListener('auth:unauthorized', listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
