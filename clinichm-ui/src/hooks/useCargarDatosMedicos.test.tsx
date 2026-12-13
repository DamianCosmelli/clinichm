import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import useCargarDatosMedicos from './useCargarDatosMedicos';

const listaMedicos = vi.fn();
const listaSucursales = vi.fn();
const listaRolesComision = vi.fn();

vi.mock('../services/medicosService', () => ({
  ListaMedicos: () => listaMedicos(),
}));

vi.mock('../services/sucursalesService', () => ({
  ListaSucursales: () => listaSucursales(),
}));

vi.mock('../services/rolesComisionService', () => ({
  ListaRolesComision: () => listaRolesComision(),
}));

const medicos = [{ id: 1, nombre: 'Ana', apellido: 'Perez', matricula: 'MP-1', sucursalId: 2 }];
const sucursales = [
  { id: 2, nombre: 'Centro', direccion: 'Calle 1', ciudad: 'CABA', codigoPostal: '1000' },
];
const roles = [{ id: 3, role: 'Comision' }];

describe('useCargarDatosMedicos', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('loads medicos, sucursales and roles in one effect', async () => {
    listaMedicos.mockResolvedValue(medicos);
    listaSucursales.mockResolvedValue(sucursales);
    listaRolesComision.mockResolvedValue(roles);

    const { result } = renderHook(() => useCargarDatosMedicos());

    await waitFor(() => expect(result.current.medicos).toEqual(medicos));
    expect(result.current.sucursales).toEqual(sucursales);
    expect(result.current.roles).toEqual(roles);
    expect(listaMedicos).toHaveBeenCalledTimes(1);
    expect(listaSucursales).toHaveBeenCalledTimes(1);
    expect(listaRolesComision).toHaveBeenCalledTimes(1);
  });

  it('keeps the state empty instead of throwing when a request fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    listaMedicos.mockRejectedValue(new Error('500'));
    listaSucursales.mockResolvedValue(sucursales);
    listaRolesComision.mockResolvedValue(roles);

    const { result } = renderHook(() => useCargarDatosMedicos());

    await waitFor(() => expect(errorSpy).toHaveBeenCalled());
    expect(result.current.medicos).toEqual([]);
    expect(result.current.sucursales).toEqual([]);
    expect(result.current.roles).toEqual([]);

    errorSpy.mockRestore();
  });
});
