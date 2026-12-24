import { ENDPOINTS } from '../api/endpoints';
import { request } from '../api/apiService';

export const ListaEstadosTurno = async (): Promise<Array<{ id: number; estado: string }>> => {
  const data = await request<Array<{ id: number; estado: string }>>(ENDPOINTS.ESTADO_TURNOS);
  return data.map((estado) => ({
    id: estado.id,
    estado: estado.estado,
  }));
};
