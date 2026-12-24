import { ENDPOINTS } from '../api/endpoints';
import { Tratamiento } from '../models/Tratamiento';
import { request } from '../api/apiService';

export const ListaTratamientos = async (): Promise<Tratamiento[]> => {
  const data = await request<Tratamiento[]>(ENDPOINTS.TRATAMIENTOS);
  return data.map((tratamiento) => ({
    id: tratamiento.id,
    nombreTratamiento: tratamiento.nombreTratamiento,
    descripcion: tratamiento.descripcion,
    sucursalId: tratamiento.sucursalId,
    precioEfectivo: tratamiento.precioEfectivo,
    precioOtrosMediosDePago: tratamiento.precioOtrosMediosDePago,
    comision: tratamiento.comision,
    comisionEncargado: tratamiento.comisionEncargado,
    comisionEspecial: tratamiento.comisionEspecial, // Nuevo campo agregado
  }));
};

export const obtenerTratamientoPorId = (tratamientoId: number): Promise<Tratamiento> =>
  request<Tratamiento>(`${ENDPOINTS.TRATAMIENTOS}/${tratamientoId}`);

export const actualizarTratamiento = (
  tratamientoId: number,
  tratamiento: Partial<Tratamiento>,
): Promise<void> =>
  request<void>(`${ENDPOINTS.TRATAMIENTOS}/${tratamientoId}`, {
    method: 'PUT',
    body: tratamiento,
    parse: 'none',
  });

export const crearTratamiento = (tratamiento: Partial<Tratamiento>): Promise<void> =>
  request<void>(ENDPOINTS.TRATAMIENTOS, {
    method: 'POST',
    body: tratamiento,
    parse: 'none',
  });
