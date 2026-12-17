import { ENDPOINTS } from '../api/endpoints';
import { CierreCaja } from '../models/CierreCaja';
import { CierreCajaInfo } from '../models/CierreCajaInfo';
import { request } from '../api/apiService';

export const fetchCierresCaja = async (): Promise<CierreCaja[]> => {
  const data = await request<CierreCaja[]>(ENDPOINTS.CIERRES_CAJA);
  return data.map((cierre) => ({
    ...cierre,
    fechaHora: new Date(cierre.fechaHora).toISOString(), // Asegurar formato ISO
  }));
};

export const ObtenerCierreCajaInfo = (id: number): Promise<CierreCajaInfo> =>
  request<CierreCajaInfo>(`${ENDPOINTS.CIERRES_CAJA}/cierre-info/${id}`);

export const generarInformeCierreCaja = (id: number): Promise<Blob> =>
  request<Blob>(`${ENDPOINTS.CIERRES_CAJA}/reporte-cierre/${id}`, {
    parse: 'blob',
    headers: { Accept: '*/*' },
  });

export const procesarCierreDiario = (data: {
  idSucursal: number;
  fechaHora: string;
}): Promise<CierreCaja> =>
  request<CierreCaja>(`${ENDPOINTS.CIERRES_CAJA}/procesar-cierre-diario`, {
    method: 'POST',
    body: data,
  });

export const obtenerCierreCaja = async (id: number): Promise<CierreCaja> => {
  const data = await request<CierreCaja>(`${ENDPOINTS.CIERRES_CAJA}/${id}`);
  return {
    ...data,
    fechaHora: new Date(data.fechaHora).toISOString(), // Asegurar formato ISO
  };
};

export const generarInformeCajaCentral = (fecha: string): Promise<Blob> =>
  request<Blob>(`${ENDPOINTS.CIERRES_CAJA}/reporte-central`, {
    query: { fecha: fecha.substring(0, 10) },
    parse: 'blob',
    headers: { Accept: '*/*' },
  });

export const cambiarMetodoPagoComision = (idComision: number): Promise<boolean> =>
  request<boolean>(`${ENDPOINTS.CIERRES_CAJA}/cambiar-metodo-pago-comision/${idComision}`, {
    method: 'PUT',
  });
