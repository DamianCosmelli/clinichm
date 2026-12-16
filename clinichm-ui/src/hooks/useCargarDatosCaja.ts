import { logError } from '../utils/logger';
import { useEffect, useState } from 'react';
import {
  fetchMovimientosCaja,
  fetchResumenCaja,
  type ResumenCajaQuery,
  type ResumenCaja,
} from '../services/MovimientoCajaService';
import { fetchMediosDePago } from '../services/mediosDePagoService';
import { ListaSucursales } from '../services/sucursalesService';
import { fetchCierresCaja } from '../services/cierreCajaService';
import type { MovimientoCaja } from '../models/MovimientoCaja';
import type { MedioDePago } from '../models/MedioDePago';
import type { CierreCaja } from '../models/CierreCaja';

interface DatosCaja {
  movimientos: MovimientoCaja[];
  totalMovimientos: number;
  resumen: ResumenCaja;
  mediosDePago: MedioDePago[];
  sucursales: { id: number; nombre: string }[];
  cierresCaja: CierreCaja[];
  error: string | null;
}

const RESUMEN_VACIO: ResumenCaja = {
  totalesPorMedio: [],
  ingresosTotales: 0,
  serieMontos: [],
};

type CajaQuery = ResumenCajaQuery & { page?: number; pageSize?: number };

const useCargarDatosCaja = (query: CajaQuery = {}) => {
  const [datos, setDatos] = useState<DatosCaja>({
    movimientos: [],
    totalMovimientos: 0,
    resumen: RESUMEN_VACIO,
    mediosDePago: [],
    sucursales: [],
    cierresCaja: [],
    error: null,
  });

  const { page, pageSize, tipoMovimiento, medioPago, sucursal, mes } = query;

  // Catálogos y cierres: no dependen de los filtros, se cargan una vez.
  useEffect(() => {
    const cargarDatos = async () => {
      try {
        const [mediosDePagoData, sucursalesData, cierresCajaData] = await Promise.all([
          fetchMediosDePago(),
          ListaSucursales(),
          fetchCierresCaja(),
        ]);

        setDatos((prev) => ({
          ...prev,
          mediosDePago: mediosDePagoData,
          sucursales: sucursalesData,
          cierresCaja: cierresCajaData,
        }));
      } catch (error) {
        logError('Error al cargar los datos:', error);
        setDatos((prev) => ({ ...prev, error: 'Error al cargar los datos. Por favor, inténtelo de nuevo más tarde.' }));
      }
    };

    cargarDatos();
  }, []);

  // Movimientos y totales: el filtro y la página viajan al servidor, que devuelve la página y el
  // resumen ya calculado sobre el mismo conjunto filtrado.
  useEffect(() => {
    let cancelado = false;

    const cargarMovimientos = async () => {
      try {
        const [pagina, resumen] = await Promise.all([
          fetchMovimientosCaja({ page, pageSize, tipoMovimiento, medioPago, sucursal, mes }),
          fetchResumenCaja({ tipoMovimiento, medioPago, sucursal, mes }),
        ]);

        if (cancelado) {
          return;
        }

        setDatos((prev) => ({
          ...prev,
          movimientos: pagina.items,
          totalMovimientos: pagina.total,
          resumen,
          error: null,
        }));
      } catch (error) {
        if (!cancelado) {
          logError('Error al cargar los movimientos de caja:', error);
          setDatos((prev) => ({ ...prev, error: 'Error al cargar los datos. Por favor, inténtelo de nuevo más tarde.' }));
        }
      }
    };

    cargarMovimientos();

    return () => {
      cancelado = true;
    };
  }, [page, pageSize, tipoMovimiento, medioPago, sucursal, mes]);

  return datos;
};

export default useCargarDatosCaja;
