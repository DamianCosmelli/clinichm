import { afterEach, describe, expect, it, vi } from 'vitest';
import { buscarPacientePorDNI } from './pacientesService';
import { NOTIFICATION_EVENT } from '../utils/notification';

const stubFetch = (response: Partial<Response>) => {
  const fetchMock = vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

describe('buscarPacientePorDNI', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the patient when the backend finds one', async () => {
    const paciente = { id: 1, nombre: 'Ana', apellido: 'Perez', dni: '30111222' };
    stubFetch({ ok: true, status: 200, json: async () => paciente });

    await expect(buscarPacientePorDNI('30111222')).resolves.toEqual(paciente);
  });

  it('returns null for a 404 without raising a notification', async () => {
    stubFetch({
      ok: false,
      status: 404,
      json: async () => ({ message: 'Recurso no encontrado' }),
    });
    const notifyListener = vi.fn();
    window.addEventListener(NOTIFICATION_EVENT, notifyListener);

    await expect(buscarPacientePorDNI('99999999')).resolves.toBeNull();

    window.removeEventListener(NOTIFICATION_EVENT, notifyListener);
    expect(notifyListener).not.toHaveBeenCalled();
  });

  it('propagates a server failure so the caller can surface it', async () => {
    stubFetch({ ok: false, status: 500, json: async () => ({ message: 'Error interno' }) });

    await expect(buscarPacientePorDNI('30111222')).rejects.toMatchObject({ status: 500 });
  });
});
