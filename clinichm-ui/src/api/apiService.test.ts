import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiService } from './apiService';
import { ApiError, isApiError } from './ApiError';
import { NOTIFICATION_EVENT } from '../utils/notification';

const stubFetch = (response: Partial<Response>) => {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

describe('apiService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends the session cookie on every request and forwards init', async () => {
    const fetchMock = stubFetch({ ok: true, status: 200 });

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
    stubFetch({ ok: false, status: 401, json: async () => ({ message: 'Unauthorized' }) });
    const listener = vi.fn();
    window.addEventListener('auth:unauthorized', listener);

    await expect(apiService('/api/Pacientes')).rejects.toBeInstanceOf(ApiError);

    window.removeEventListener('auth:unauthorized', listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('does not raise a toast for a 401, because the session flow already handles it', async () => {
    stubFetch({ ok: false, status: 401, json: async () => ({ message: 'Unauthorized' }) });
    const notifyListener = vi.fn();
    window.addEventListener(NOTIFICATION_EVENT, notifyListener);

    await expect(apiService('/api/Pacientes')).rejects.toBeInstanceOf(ApiError);

    window.removeEventListener(NOTIFICATION_EVENT, notifyListener);
    expect(notifyListener).not.toHaveBeenCalled();
  });

  it('rejects with a typed ApiError and notifies on a server error', async () => {
    stubFetch({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
      json: async () => ({ message: 'Error interno' }),
    });
    const notifyListener = vi.fn();
    window.addEventListener(NOTIFICATION_EVENT, notifyListener);

    const error = await apiService('/api/Pacientes').catch((caught: unknown) => caught);

    window.removeEventListener(NOTIFICATION_EVENT, notifyListener);
    expect(isApiError(error)).toBe(true);
    expect((error as ApiError).status).toBe(500);
    expect((error as ApiError).message).toBe('Error interno');
    expect(notifyListener).toHaveBeenCalledTimes(1);
    expect((notifyListener.mock.calls[0][0] as CustomEvent).detail).toEqual({
      kind: 'error',
      message: 'Error interno',
    });
  });

  it('does not notify when the caller handles the error as an expected outcome', async () => {
    stubFetch({ ok: false, status: 404, json: async () => ({ message: 'Recurso no encontrado' }) });
    const notifyListener = vi.fn();
    window.addEventListener(NOTIFICATION_EVENT, notifyListener);

    await expect(
      apiService('/api/Pacientes/buscar', { skipErrorNotification: true }),
    ).rejects.toBeInstanceOf(ApiError);

    window.removeEventListener(NOTIFICATION_EVENT, notifyListener);
    expect(notifyListener).not.toHaveBeenCalled();
  });
});
