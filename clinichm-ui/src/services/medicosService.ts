import { ENDPOINTS } from '../api/endpoints';
import { Medico } from '../models/Medico';
import { request } from '../api/apiService';

export const ListaMedicos = (): Promise<Medico[]> => request<Medico[]>(ENDPOINTS.MEDICOS);

export const obtenerMedicoPorId = (medicoId: number): Promise<Medico> =>
  request<Medico>(`${ENDPOINTS.MEDICOS}/${medicoId}`);

export const crearMedico = (medico: Partial<Medico>): Promise<void> =>
  request<void>(ENDPOINTS.MEDICOS, {
    method: 'POST',
    body: medico,
    parse: 'none',
  });

export const actualizarMedico = (medicoId: number, medico: Partial<Medico>): Promise<void> =>
  request<void>(`${ENDPOINTS.MEDICOS}/${medicoId}`, {
    method: 'PUT',
    body: medico,
    parse: 'none',
  });
