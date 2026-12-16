import { logError } from '../utils/logger';
import { ENDPOINTS } from '../api/endpoints';
import { MovimientoCaja } from '../models/MovimientoCaja';
import { apiService } from '../api/apiService';
import { Pago } from '../models/Pagos';

export const crearMovimientoCaja = async (movimientoData: MovimientoCaja) => {
  try {
    const response = await apiService(ENDPOINTS.MOVIMIENTOS_CAJA, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(movimientoData),
    });

    if (!response.ok) {
      const errorData = await response.json();
      logError('Error del servidor:', errorData);
      throw new Error('Error al crear un nuevo movimiento de caja');
    }

    const data = await response.json();

    return data; // Retorna el movimiento de caja guardado
  } catch (error) {
    logError('Error al crear movimiento de caja:', error);
    throw error;
  }
};

export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface MovimientosCajaQuery {
  page?: number;
  pageSize?: number;
  tipoMovimiento?: string;
  medioPago?: number;
  sucursal?: number;
  mes?: number;
  idCierreCaja?: number;
}

export type ResumenCajaQuery = Pick<
  MovimientosCajaQuery,
  'tipoMovimiento' | 'medioPago' | 'sucursal' | 'mes'
>;

export interface ResumenCaja {
  totalesPorMedio: Array<{ idMedioPago: number; total: number }>;
  ingresosTotales: number;
  serieMontos: number[];
}

const buildQueryString = (query: Record<string, string | number | undefined>): string => {
  const params = new URLSearchParams();

  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined) {
      params.set(key, String(value));
    }
  });

  const queryString = params.toString();
  return queryString ? `?${queryString}` : '';
};

/**
 * Una página de movimientos. El panel de caja filtraba en el navegador y por eso necesitaba la
 * tabla completa; ahora los filtros viajan con la página y el total viene del servidor.
 */
export const fetchMovimientosCaja = async (
  query: MovimientosCajaQuery = {},
): Promise<PagedResult<MovimientoCaja>> => {
  try {
    const response = await apiService(
      `${ENDPOINTS.MOVIMIENTOS_CAJA}${buildQueryString({ ...query })}`,
      {
        headers: {
          Accept: 'application/json',
        },
      },
    );

    if (!response.ok) {
      throw new Error('Error al obtener los movimientos de caja');
    }

    const data: PagedResult<MovimientoCaja> = await response.json();

    if (!data || !Array.isArray(data.items)) {
      throw new Error('El formato de los datos recibidos no es válido.');
    }

    return {
      ...data,
      items: data.items.map((movimiento) => ({
        ...movimiento,
        idMedioPago: movimiento.idMedioPago, // Asegurar que se incluya idMedioPago
      })),
    };
  } catch (error) {
    logError('Error al obtener los movimientos de caja:', error);
    throw error;
  }
};

/**
 * Totales del panel de caja para el filtro vigente. Reemplaza la suma que hacía la pantalla
 * sobre todos los movimientos descargados.
 */
export const fetchResumenCaja = async (query: ResumenCajaQuery = {}): Promise<ResumenCaja> => {
  try {
    const response = await apiService(
      `${ENDPOINTS.MOVIMIENTOS_CAJA}/resumen${buildQueryString({ ...query })}`,
      {
        headers: {
          Accept: 'application/json',
        },
      },
    );

    if (!response.ok) {
      throw new Error('Error al obtener el resumen de caja');
    }

    const data: ResumenCaja = await response.json();

    if (!data || !Array.isArray(data.totalesPorMedio) || !Array.isArray(data.serieMontos)) {
      throw new Error('El formato del resumen recibido no es válido.');
    }

    return data;
  } catch (error) {
    logError('Error al obtener el resumen de caja:', error);
    throw error;
  }
};

/**
 * Movimientos de un cierre. Está acotado por clave: el cierre necesita todos sus movimientos para
 * calcular sus totales, no una página.
 */
export const fetchMovimientosDeCierre = async (idCierreCaja: number): Promise<MovimientoCaja[]> => {
  try {
    const response = await apiService(`${ENDPOINTS.MOVIMIENTOS_CAJA}/cierre/${idCierreCaja}`, {
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Error al obtener los movimientos del cierre de caja');
    }

    const data: MovimientoCaja[] = await response.json();

    if (!Array.isArray(data)) {
      throw new Error('El formato de los datos recibidos no es válido.');
    }

    return data;
  } catch (error) {
    logError('Error al obtener los movimientos del cierre de caja:', error);
    throw error;
  }
};
export const crearPago = async (pagoData: Pago) => {
  try {
    const response = await apiService(`${ENDPOINTS.MOVIMIENTO_CAJA}/procesar-pago`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(pagoData),
    });

    if (!response.ok) {
      const errorData = await response.json();
      logError('Error del servidor:', errorData);
      throw new Error('Error al crear un nuevo pago');
    }

    const data = await response.json();

    return data; // Retorna el movimiento de caja guardado
  } catch (error) {
    logError('Error al crear pago:', error);
    throw error;
  }
};
export const generarInformeMovimientosyCom = async (sucursal: number): Promise<Blob> => {
  try {
    const query = new URLSearchParams({
      sucursal: sucursal.toString()});

    const response = await apiService(`${ENDPOINTS.MOVIMIENTO_CAJA}/hoy?${query}`, {
      method: 'GET',
      headers: {
        Accept: '*/*',
      },
    });

    if (!response.ok) {
      logError(`Error HTTP: ${response.status} ${response.statusText}`);
      throw new Error('Error al generar el informe de movimientos y comisiones');
    }

    return await response.blob(); // Retornar el archivo como Blob
  } catch (error) {
    logError('Error al generar el informe de movimientos y comisiones:', error);
    throw error;
  }
};