import { ENDPOINTS } from '../api/endpoints';
import { MovimientoCaja } from '../models/MovimientoCaja';
import { request } from '../api/apiService';
import { Pago } from '../models/Pagos';

export const crearMovimientoCaja = (movimientoData: MovimientoCaja): Promise<MovimientoCaja> =>
  request<MovimientoCaja>(ENDPOINTS.MOVIMIENTOS_CAJA, {
    method: 'POST',
    body: movimientoData,
  });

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

/**
 * Una página de movimientos. El panel de caja filtraba en el navegador y por eso necesitaba la
 * tabla completa; ahora los filtros viajan con la página y el total viene del servidor.
 */
export const fetchMovimientosCaja = async (
  query: MovimientosCajaQuery = {},
): Promise<PagedResult<MovimientoCaja>> => {
  const data = await request<PagedResult<MovimientoCaja>>(ENDPOINTS.MOVIMIENTOS_CAJA, {
    query: {
      page: query.page,
      pageSize: query.pageSize,
      tipoMovimiento: query.tipoMovimiento,
      medioPago: query.medioPago,
      sucursal: query.sucursal,
      mes: query.mes,
      idCierreCaja: query.idCierreCaja,
    },
  });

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
};

/**
 * Totales del panel de caja para el filtro vigente. Reemplaza la suma que hacía la pantalla
 * sobre todos los movimientos descargados.
 */
export const fetchResumenCaja = async (query: ResumenCajaQuery = {}): Promise<ResumenCaja> => {
  const data = await request<ResumenCaja>(`${ENDPOINTS.MOVIMIENTOS_CAJA}/resumen`, {
    query: {
      tipoMovimiento: query.tipoMovimiento,
      medioPago: query.medioPago,
      sucursal: query.sucursal,
      mes: query.mes,
    },
  });

  if (!data || !Array.isArray(data.totalesPorMedio) || !Array.isArray(data.serieMontos)) {
    throw new Error('El formato del resumen recibido no es válido.');
  }

  return data;
};

/**
 * Movimientos de un cierre. Está acotado por clave: el cierre necesita todos sus movimientos para
 * calcular sus totales, no una página.
 */
export const fetchMovimientosDeCierre = async (idCierreCaja: number): Promise<MovimientoCaja[]> => {
  const data = await request<MovimientoCaja[]>(
    `${ENDPOINTS.MOVIMIENTOS_CAJA}/cierre/${idCierreCaja}`,
  );

  if (!Array.isArray(data)) {
    throw new Error('El formato de los datos recibidos no es válido.');
  }

  return data;
};

export const crearPago = (pagoData: Pago): Promise<{ resultado?: string }> =>
  request<{ resultado?: string }>(`${ENDPOINTS.MOVIMIENTO_CAJA}/procesar-pago`, {
    method: 'POST',
    body: pagoData,
  });

export const generarInformeMovimientosyCom = (sucursal: number): Promise<Blob> =>
  request<Blob>(`${ENDPOINTS.MOVIMIENTO_CAJA}/hoy`, {
    query: { sucursal },
    parse: 'blob',
    headers: { Accept: '*/*' },
  });
