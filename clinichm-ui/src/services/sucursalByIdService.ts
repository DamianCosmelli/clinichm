import { ENDPOINTS } from '../api/endpoints';
import { request } from '../api/apiService';

export const SucursalById = async (sucursalId: number) => {
  const sucursal = await request<{ id: number; nombre: string }>(
    `${ENDPOINTS.SUCURSALES}/${sucursalId}`,
  );
  return {
    id: sucursal.id,
    nombre: sucursal.nombre,
  };
};
