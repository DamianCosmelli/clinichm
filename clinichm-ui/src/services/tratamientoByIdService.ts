import { ENDPOINTS } from '../api/endpoints';
import { request } from '../api/apiService';

export const TratamientoById = async (tratamientoId: number) => {
  const tratamiento = await request<{ id: number; nombreTratamiento: string }>(
    `${ENDPOINTS.TRATAMIENTOS}/${tratamientoId}`,
  );
  return {
    id: tratamiento.id,
    nombre: tratamiento.nombreTratamiento,
  };
};
