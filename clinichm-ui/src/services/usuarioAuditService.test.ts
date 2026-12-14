import { afterEach, describe, expect, it, vi } from 'vitest';
import { ObtenerSesionesPorLote, ObtenerUsuarioAudit } from './usuarioAuditService';

const jsonResponse = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

const stubFetch = (body: unknown) => {
  const fetchMock = vi.fn().mockResolvedValue(jsonResponse(body));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

describe('usuarioAuditService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads the session history of one user from its own endpoint', async () => {
    const fetchMock = stubFetch([
      {
        id: 9,
        usuarioId: 7,
        loginTime: '2026-12-12T10:00:00',
        logoutTime: null,
        ip: '10.0.0.1',
        navegador: 'Firefox',
        sesion: 'Activa',
      },
    ]);

    const auditorias = await ObtenerUsuarioAudit(7);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/UsuarioAudit/7');
    expect(auditorias).toEqual([
      {
        id: 9,
        usuarioId: 7,
        loginTime: '2026-12-12T10:00:00',
        logoutTime: null,
        ip: '10.0.0.1',
        navegador: 'Firefox',
        sesion: 'Activa',
      },
    ]);
  });

  it('requests the sessions of 50 users with a single HTTP call', async () => {
    const fetchMock = stubFetch([
      { id: 1, usuarioId: 1, loginTime: '2026-12-12T10:00:00', sesion: 'Activa' },
    ]);
    const userIds = Array.from({ length: 50 }, (_, index) => index + 1);

    const sesiones = await ObtenerSesionesPorLote(userIds);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain(
      `/api/UsuarioAudit/sessions?${userIds.map((id) => `userIds=${id}`).join('&')}`,
    );
    expect(sesiones[0]).toMatchObject({ usuarioId: 1, sesion: 'Activa' });
  });
});
