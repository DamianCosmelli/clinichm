import config from '../api/config';
import { request } from '../api/apiService';

export const deleteEntidad = (entidad: string, id: number): Promise<void> =>
  request<void>(`${config.apiBaseUrl}api/${entidad}/${id}`, {
    method: 'DELETE',
    parse: 'none',
  });
