import { afterEach, describe, expect, it, vi } from 'vitest';
import { changePassword, fetchCurrentUser, login, logout } from './authService';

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

  it('returns null when the credentials are rejected', async () => {
    stubFetch(jsonResponse({ message: 'invalid' }, 401));

    await expect(login('ana', 'wrong')).resolves.toBeNull();
  });

  it('reads the current session and returns null without one', async () => {
    stubFetch(jsonResponse({ message: 'unauthorized' }, 401));

    await expect(fetchCurrentUser()).resolves.toBeNull();
  });

  it('logs out through the auth endpoint', async () => {
    const fetchMock = stubFetch(jsonResponse(null, 204));

    await logout();

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/auth\/logout$/);
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
  });

  it('reports whether the password change succeeded', async () => {
    stubFetch(jsonResponse(null, 204));
    await expect(changePassword('old', 'new')).resolves.toBe(true);

    stubFetch(jsonResponse({ message: 'bad' }, 400));
    await expect(changePassword('old', 'new')).resolves.toBe(false);
  });
});
