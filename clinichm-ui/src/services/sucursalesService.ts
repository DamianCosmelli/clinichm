import { ENDPOINTS } from '../api/endpoints';
import { Sucursal } from '../models/Sucursal';
import { request } from '../api/apiService';

export const ListaSucursales = async (): Promise<Sucursal[]> => {
  const data = await request<Sucursal[]>(ENDPOINTS.SUCURSALES);
  return data.map((sucursal) => ({
    id: sucursal.id,
    nombre: sucursal.nombre,
    direccion: sucursal.direccion,
    ciudad: sucursal.ciudad,
    codigoPostal: sucursal.codigoPostal,
  }));
};

export const obtenerSucursalPorId = (sucursalId: number): Promise<Sucursal> =>
  request<Sucursal>(`${ENDPOINTS.SUCURSALES}/${sucursalId}`);

export const crearSucursal = (sucursal: Partial<Sucursal>): Promise<void> =>
  request<void>(ENDPOINTS.SUCURSALES, {
    method: 'POST',
    body: sucursal,
    parse: 'none',
  });

export const actualizarSucursal = (
  sucursalId: number,
  sucursal: Partial<Sucursal>,
): Promise<void> =>
  request<void>(`${ENDPOINTS.SUCURSALES}/${sucursalId}`, {
    method: 'PUT',
    body: sucursal,
    parse: 'none',
  });
