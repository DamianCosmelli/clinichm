import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import useCargarDatosUsuarios from './useCargarDatosUsuarios';

const listaUsuarios = vi.fn();
const listaSucursales = vi.fn();
const listaRoles = vi.fn();
const obtenerSesionesPorLote = vi.fn();

vi.mock('../services/usuariosService', () => ({
  ListaUsuarios: () => listaUsuarios(),
}));

vi.mock('../services/sucursalesService', () => ({
  ListaSucursales: () => listaSucursales(),
}));

vi.mock('../services/rolesService', () => ({
  ListaRoles: () => listaRoles(),
}));

vi.mock('../services/usuarioAuditService', () => ({
  ObtenerSesionesPorLote: (usuarioIds: number[]) => obtenerSesionesPorLote(usuarioIds),
}));

const usuarios = Array.from({ length: 50 }, (_, index) => ({
  id: index + 1,
  nombre: `Usuario${index + 1}`,
  apellido: 'Prueba',
  sucursalID: 1,
  rolId: 2,
}));

const sucursales = [
  { id: 1, nombre: 'Centro', direccion: 'Calle 1', ciudad: 'CABA', codigoPostal: '1000' },
];
const roles = [{ id: 2, nombre: 'Recepción' }];

describe('useCargarDatosUsuarios', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('loads the sessions of 50 users with a single batch request', async () => {
    listaUsuarios.mockResolvedValue(usuarios);
    listaSucursales.mockResolvedValue(sucursales);
    listaRoles.mockResolvedValue(roles);
    obtenerSesionesPorLote.mockResolvedValue([
      {
        id: 1,
        usuarioId: 1,
        loginTime: '2026-12-12T10:00:00',
        logoutTime: null,
        sesion: 'Activa',
      },
    ]);

    const { result } = renderHook(() => useCargarDatosUsuarios());

    await waitFor(() => expect(result.current.sesiones[1]?.[0]?.estado).toBe('Activa'));

    expect(result.current.usuarios).toHaveLength(50);
    expect(result.current.sucursales).toEqual(sucursales);
    expect(result.current.roles).toEqual(roles);
    expect(obtenerSesionesPorLote).toHaveBeenCalledTimes(1);
    expect(obtenerSesionesPorLote).toHaveBeenCalledWith(usuarios.map((usuario) => usuario.id));
    expect(result.current.sesiones[1][0].fechaHora).not.toBe('N/A');
  });

  it('keeps the session map empty instead of throwing when the batch request fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    listaUsuarios.mockResolvedValue(usuarios);
    listaSucursales.mockResolvedValue(sucursales);
    listaRoles.mockResolvedValue(roles);
    obtenerSesionesPorLote.mockRejectedValue(new Error('500'));

    const { result } = renderHook(() => useCargarDatosUsuarios());

    await waitFor(() => expect(errorSpy).toHaveBeenCalled());
    expect(result.current.usuarios).toHaveLength(50);
    expect(result.current.sesiones).toEqual({});
    expect(obtenerSesionesPorLote).toHaveBeenCalledTimes(1);

    errorSpy.mockRestore();
  });
});
