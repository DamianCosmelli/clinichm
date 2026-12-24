import { logError } from '../utils/logger';
const API_URL = 'https://dolarapi.com/v1/dolares/blue';

/** Cotización externa (no es la API de ClinicHM): cualquier fallo devuelve `null`. */
export const obtenerCotizacionDolar = async (): Promise<number | null> => {
  try {
    const response = await fetch(API_URL);
    if (!response.ok) {
      return null;
    }
    const data = await response.json();
    return data?.venta || null; // Retorna el valor de venta del dólar blue
  } catch (error) {
    logError('Error al obtener la cotización del dólar:', error);
    return null;
  }
};
