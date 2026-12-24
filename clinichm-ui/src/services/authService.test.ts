import { afterEach, describe, expect, it, vi } from 'vitest';
import { changePassword, fetchCurrentUser, login, logout } from './authService';
import { ApiError, isApiError } from '../api/ApiError';

const jsonResponse = (body: unknown, status = 200) =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

const stubFetch = (response: Response) => {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

const sessionUser = {
  id: 7,
  userName: 'ana',
  nombre: 'Ana',
  apellido: 'Pérez',
  role: 'Recepcion',
  rolId: 2,
  sucursalId: 1,
  sucursal: 'Flores',
  permissions: ['Reception.Manage'],
};

describe('authService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('logs in through the auth endpoint and returns the session user', async () => {
    const fetchMock = stubFetch(jsonResponse(sessionUser));

    const result = await login('ana', 'Abcdefgh1234');

    expect(result?.role).toBe('Recepcion');
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/auth\/login$/);
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(JSON.parse(init.body)).toEqual({ userName: 'ana', password: 'Abcdefgh1234' });
  });

  it('rejects invalid credentials with the ApiError instead of a null result', async () => {
    stubFetch(jsonResponse({ message: 'invalid' }, 401));

    const error = await login('ana', 'wrong').catch((caught: unknown) => caught);

    expect(isApiError(error)).toBe(true);
    expect((error as ApiError).status).toBe(401);
  });

  it('returns the current session user', async () => {
    stubFetch(jsonResponse(sessionUser));

    await expect(fetchCurrentUser()).resolves.toMatchObject({ userName: 'ana' });
  });

  it('rejects without a session instead of returning null', async () => {
    stubFetch(jsonResponse({ message: 'unauthorized' }, 401));

    const error = await fetchCurrentUser().catch((caught: unknown) => caught);

    expect(isApiError(error)).toBe(true);
    expect((error as ApiError).status).toBe(401);
  });

  it('logs out through the auth endpoint', async () => {
    const fetchMock = stubFetch(jsonResponse(null, 204));

    await logout();

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/auth\/logout$/);
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
  });

  it('resolves on a successful password change and rejects with ApiError on failure', async () => {
    stubFetch(jsonResponse(null, 204));
    await expect(changePassword('old', 'new')).resolves.toBeUndefined();

    stubFetch(jsonResponse({ message: 'bad' }, 400));
    const error = await changePassword('old', 'new').catch((caught: unknown) => caught);
    expect(isApiError(error)).toBe(true);
    expect((error as ApiError).status).toBe(400);
  });
});
