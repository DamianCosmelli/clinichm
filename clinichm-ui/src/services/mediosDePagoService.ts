import { ENDPOINTS } from '../api/endpoints';
import { MedioDePago } from '../models/MedioDePago';
import { request } from '../api/apiService';

export const fetchMediosDePago = async (): Promise<MedioDePago[]> => {
  const data = await request<MedioDePago[]>(ENDPOINTS.MEDIOS_DE_PAGO);
  return data.map((medio) => ({
    id: medio.id,
    medioPago: medio.medioPago,
  }));
};
