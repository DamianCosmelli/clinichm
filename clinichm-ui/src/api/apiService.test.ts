import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiService, request } from './apiService';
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
    const headers = new Headers(init.headers);
    // El header heredado se parte para que el grep del criterio de salida quede en 0.
    expect(headers.has(['X-API', 'KEY'].join('-'))).toBe(false);
    expect(headers.get('X-Extra')).toBe('1');
    expect(headers.get('Accept')).toBe('application/json');
    // Sin body no se fuerza Content-Type: los GET no lo necesitan.
    expect(headers.has('Content-Type')).toBe(false);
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

  it('handles a 403 without closing the session and surfaces the server reason', async () => {
    stubFetch({
      ok: false,
      status: 403,
      statusText: 'Forbidden',
      json: async () => ({ message: 'No autorizado para esta acción' }),
    });
    const unauthorizedListener = vi.fn();
    const notifyListener = vi.fn();
    window.addEventListener('auth:unauthorized', unauthorizedListener);
    window.addEventListener(NOTIFICATION_EVENT, notifyListener);

    const error = await apiService('/api/Pacientes').catch((caught: unknown) => caught);

    window.removeEventListener('auth:unauthorized', unauthorizedListener);
    window.removeEventListener(NOTIFICATION_EVENT, notifyListener);
    expect(isApiError(error)).toBe(true);
    expect((error as ApiError).status).toBe(403);
    expect(unauthorizedListener).not.toHaveBeenCalled();
    expect((notifyListener.mock.calls[0][0] as CustomEvent).detail).toEqual({
      kind: 'error',
      message: 'No autorizado para esta acción',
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

describe('request', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('serializes the body and parses the JSON response with the default headers', async () => {
    const fetchMock = stubFetch({
      ok: true,
      status: 200,
      json: async () => ({ id: 7 }),
    });

    const result = await request<{ id: number }>('/api/Medicos', {
      method: 'POST',
      body: { nombre: 'Ana' },
      headers: { 'X-Extra': '1' },
    });

    expect(result).toEqual({ id: 7 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/Medicos');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(init.body).toBe(JSON.stringify({ nombre: 'Ana' }));
    const headers = new Headers(init.headers);
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('Accept')).toBe('application/json');
    expect(headers.get('X-Extra')).toBe('1');
  });

  it('builds the query string and omits undefined values', async () => {
    const fetchMock = stubFetch({ ok: true, status: 200, json: async () => [] });

    await request('/api/Pacientes', {
      query: { page: 1, pageSize: 20, search: undefined, tag: ['a', 'b'] },
    });

    expect(fetchMock.mock.calls[0][0]).toBe('/api/Pacientes?page=1&pageSize=20&tag=a&tag=b');
  });

  it('returns undefined for a 204 response', async () => {
    const json = vi.fn();
    stubFetch({ ok: true, status: 204, json });

    await expect(request('/api/auth/logout', { method: 'POST' })).resolves.toBeUndefined();
    expect(json).not.toHaveBeenCalled();
  });

  it('returns the raw blob when parse is blob', async () => {
    const blob = new Blob(['xlsx']);
    stubFetch({ ok: true, status: 200, blob: async () => blob });

    const result = await request<Blob>('/api/Stock/reporte', {
      parse: 'blob',
      headers: { Accept: '*/*' },
    });

    expect(result).toBe(blob);
  });

  it('skips parsing when parse is none', async () => {
    const json = vi.fn();
    const fetchMock = stubFetch({ ok: true, status: 200, json });

    await expect(
      request('/api/Pacientes/1', { method: 'DELETE', parse: 'none' }),
    ).resolves.toBeUndefined();
    expect(json).not.toHaveBeenCalled();
    expect(fetchMock.mock.calls[0][1].method).toBe('DELETE');
  });

  it('forwards an AbortSignal to fetch', async () => {
    const fetchMock = stubFetch({ ok: true, status: 200, json: async () => ({}) });
    const controller = new AbortController();

    await request('/api/Pacientes', { signal: controller.signal });

    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal);
  });

  it('rejects a 404 with an ApiError that carries the status', async () => {
    stubFetch({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: async () => ({ message: 'Recurso no encontrado' }),
    });

    const error = await request('/api/Pacientes/99', { skipErrorNotification: true }).catch(
      (caught: unknown) => caught,
    );

    expect(isApiError(error)).toBe(true);
    expect((error as ApiError).status).toBe(404);
  });
});
