import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiService } from './apiService';
import config from './config';

describe('apiService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the API key header and forwards credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    await apiService('/api/Pacientes', {
      credentials: 'include',
      headers: { 'X-Extra': '1' },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/Pacientes');
    expect(init.credentials).toBe('include');
    expect(init.headers['X-API-KEY']).toBe(config.apikey);
    expect(init.headers['X-Extra']).toBe('1');
  });
});
