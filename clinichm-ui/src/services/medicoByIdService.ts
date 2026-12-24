import { ENDPOINTS } from '../api/endpoints';
import { request } from '../api/apiService';
import { Medico } from '../models/Medico';

export const MedicoById = (medicoId: number): Promise<Medico> =>
  request<Medico>(`${ENDPOINTS.MEDICOS}/${medicoId}`);
