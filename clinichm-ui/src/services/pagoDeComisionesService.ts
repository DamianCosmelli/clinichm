import { ENDPOINTS } from '../api/endpoints';
import { PagoDeComisiones } from '../models/PagoDeComisiones';
import { request } from '../api/apiService';

export const obtenerPagoDeComisionesPorCierreCaja = (
  idCierreCaja: number,
): Promise<PagoDeComisiones[]> =>
  request<PagoDeComisiones[]>(ENDPOINTS.PAGO_COMISIONES, {
    query: { idCierreCaja },
  });
