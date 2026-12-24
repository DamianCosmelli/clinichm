import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import { logError } from '../utils/logger';
import { ROLES } from '../utils/roles';
import type { User } from '../utils/authContext';
import useCargarDatosCaja from './useCargarDatosCaja';
import { generarInformeCajaCentral } from '../services/cierreCajaService';
import { generarInformeMovimientosyCom } from '../services/MovimientoCajaService';
import iconoCobro from '../assets/icono-cobro.svg';
import iconoTarjeta from '../assets/icon-tarjeta.svg';
import imagenMercadoPago from '../assets/imagen-mercadoPago.png';

export const PAGE_SIZE = 25;

const GREEN_AMOUNT_CLASS =
  'w-full text-center text-[#005B4B] text-[16px] font-poppins font-semibold leading-[22.4px] break-words';
const BLACK_AMOUNT_CLASS =
  'w-full text-center text-[#000000] text-[16px] font-poppins font-semibold leading-[22.4px] break-words';
const GRAY_AMOUNT_CLASS =
  'w-full text-center text-gray-600 text-[16px] font-poppins font-semibold leading-[22.4px] break-words';

const MOVEMENT_ICON_MAP: Record<number, string> = {
  2: iconoCobro, // Efectivo Dólar
  1: iconoCobro, // Efectivo Peso
  4: iconoTarjeta, // Tarjeta de Crédito
  3: iconoTarjeta, // Tarjeta de Débito
  5: imagenMercadoPago, // Transferencia
  6: iconoCobro, // Sin Cargo
};

const PAYMENT_ICON_MAP: Record<number, string> = {
  2: iconoCobro, // Efectivo Dólar
  1: iconoCobro, // Efectivo Peso
  4: iconoTarjeta, // Tarjeta de Crédito
  3: iconoTarjeta, // Tarjeta de Débito
  5: imagenMercadoPago, // Transferencia
};

export interface CajaFiltro {
  mes: string;
  tipoMovimiento: string;
  medioPago: string;
  sucursal: string;
}

export interface UseCajaPanelOptions {
  user: User | null;
  navigate: (path: string) => void;
}

export interface MontoTabla {
  className: string;
  text: string;
  textoDias: string;
}

export interface MovimientoTablaRow {
  movimiento: {
    iconSrc: string;
    medioPagoNombre: string;
  };
  operacion: string;
  sede: string;
  monto: MontoTabla;
  notas: {
    id: number;
    texto: string;
    onClick: () => void;
  } | null;
}

export interface CierreTablaRow {
  cierre: {
    id: number;
    fechaSinHora: string;
    onClick: () => void;
  };
  operacion: string;
  sede: string;
  monto: MontoTabla;
}

export interface MedioPagoResumen {
  id: number;
  iconSrc: string;
  displayName: string;
  alt: string;
  montoFormateado: string;
}

const useCajaPanel = ({ user, navigate }: UseCajaPanelOptions) => {
  const [mostrarPopup, setMostrarPopup] = useState(false);
  const [fecha, setFecha] = useState<string>(new Date().toISOString().split('T')[0]); // Fecha actual
  const [filtro, setFiltro] = useState<CajaFiltro>({
    mes: 'este-mes',
    tipoMovimiento: 'todos-los-movimientos',
    medioPago: 'todos',
    sucursal: user?.role !== ROLES.ADMIN
      ? user?.usuarioData?.sucursalID?.toString() ?? 'todos'
      : 'todos',
  });
  const [page, setPage] = useState(1);

  // Los filtros que la pantalla resolvía en el navegador ahora viajan al servidor. "este-mes"
  // conserva su comportamiento histórico de NO filtrar por mes; la etiqueta engañosa es un
  // hallazgo aparte que no se corrige acá para no cambiar lo que muestra el panel por defecto.
  const filtroServidor = useMemo(() => ({
    mes: filtro.mes === 'este-mes' ? undefined : parseInt(filtro.mes, 10),
    tipoMovimiento: filtro.tipoMovimiento === 'todos-los-movimientos' ? undefined : filtro.tipoMovimiento,
    medioPago: filtro.medioPago === 'todos' ? undefined : parseInt(filtro.medioPago, 10),
    sucursal: filtro.sucursal === 'todos' ? undefined : parseInt(filtro.sucursal, 10),
  }), [filtro]);

  // Cambiar cualquier filtro vuelve a la primera página.
  useEffect(() => {
    setPage(1);
  }, [filtro]);

  const { movimientos, totalMovimientos, resumen, mediosDePago, sucursales, error, cierresCaja } =
    useCargarDatosCaja({ ...filtroServidor, page });

  const totalPages = Math.max(1, Math.ceil(totalMovimientos / PAGE_SIZE));

  // Mostrar pantalla de carga si no hay datos
  const isLoading = !movimientos.length && !cierresCaja.length;

  //mostrar popup de notas
  const [notasSeleccionadas, setNotasSeleccionadas] = useState<{ id: number; notas: string } | null>(null);
  const [verNotas, setVerNotas] = useState<boolean>(false);

  const handlerNotas = (id: number, nota: string) => {
    if (notasSeleccionadas?.id === id) {
      setNotasSeleccionadas(null);
      setVerNotas(false); // Cerrar si ya está abierto
    } else {
      setNotasSeleccionadas({ id, notas: nota });
      setVerNotas(true);
    }
  };

  const movimientosFiltradosTabla = useMemo<MovimientoTablaRow[]>(() => {
    return movimientos
      .slice() // Crear una copia para no mutar el original
      .sort((a, b) => new Date(b.fechaHora).getTime() - new Date(a.fechaHora).getTime()) // Ordenar por fecha descendente
      .map((mov) => {
        const medioPago = mediosDePago.find((medio) => medio.id === mov.idMedioPago);
        const iconSrc = medioPago ? MOVEMENT_ICON_MAP[medioPago.id] : '';
        const medioPagoNombre = medioPago ? medioPago.medioPago : 'N/A';

        const diasPasados = Math.floor((Date.now() - new Date(mov.fechaHora).getTime()) / (1000 * 60 * 60 * 24));
        const textoDias = diasPasados === -1 ? 'hoy' : `hace ${diasPasados + 1}d`; // Mostrar "hoy" si la diferencia es 0

        const montoFormateado: MontoTabla =
          medioPagoNombre.toLowerCase() === 'efectivo dolar' ? {
            className: GREEN_AMOUNT_CLASS,
            text: `U$D ${mov.monto.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`,
            textoDias,
          } : medioPagoNombre.toLowerCase() === 'sin cargo' ? {
            className: GRAY_AMOUNT_CLASS,
            text: `$${mov.monto.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`,
            textoDias,
          } : mov.tipoMovimiento.toLowerCase() === 'retiro' ||
              mov.tipoMovimiento.toLowerCase() === 'vuelto' ? {
            className: BLACK_AMOUNT_CLASS,
            text: `-${Math.abs(mov.monto).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`,
            textoDias,
          } : {
            className: GREEN_AMOUNT_CLASS,
            text: `+${mov.monto.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`,
            textoDias,
          };

        const notasMovimiento = mov.notas ? {
          id: mov.id!,
          texto: mov.notas!,
          onClick: () => handlerNotas(mov.id!, mov.notas!),
        } : null;

        return {
          movimiento: {
            iconSrc,
            medioPagoNombre,
          },
          operacion: mov.tipoMovimiento,
          sede: sucursales.find((s) => s.id === mov.idSucursal)?.nombre || 'N/A',
          monto: montoFormateado, // Formatear el monto según el medio de pago
          notas: notasMovimiento,
        };
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [movimientos, mediosDePago, sucursales]);

  const cierresFiltrados = useMemo(() => {
    return cierresCaja.filter((cierre) => {
      const mesCierre = new Date(cierre.fechaHora).getMonth() + 1; // Obtener el mes del cierre
      const cumpleMes =
        filtro.mes === 'este-mes' || mesCierre === parseInt(filtro.mes, 10);
      const cumpleSucursal =
        filtro.sucursal === 'todos' ||
        cierre.idSucursal === parseInt(filtro.sucursal, 10);
      return cumpleMes && cumpleSucursal;
    });
  }, [cierresCaja, filtro]);

  const cierresFiltradosTabla = useMemo<CierreTablaRow[]>(() => {
    return cierresFiltrados
      .slice() // Crear una copia para no mutar el original
      .sort((a, b) => new Date(b.fechaHora).getTime() - new Date(a.fechaHora).getTime()) // Ordenar por fecha descendente
      .map((cierre) => {
        const fechaSinHora = new Date(cierre.fechaHora).toLocaleDateString(); // Extraer solo la fecha
        const diasPasados = Math.floor((Date.now() - new Date(cierre.fechaHora).getTime()) / (1000 * 60 * 60 * 24));
        const textoDias = `hace ${diasPasados}d`;

        const montoFormateado: MontoTabla = cierre.montoEfectivo >= 0 ? {
          className: GREEN_AMOUNT_CLASS,
          text: `+$${cierre.montoEfectivo.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`,
          textoDias,
        } : {
          className: BLACK_AMOUNT_CLASS,
          text: `-$${Math.abs(cierre.montoEfectivo).toLocaleString('es-AR', { minimumFractionDigits: 2 })}`,
          textoDias,
        };

        return {
          cierre: {
            id: cierre.id,
            fechaSinHora,
            onClick: () => navigate(`/cierre-de-caja?id=${cierre.id}`),
          },
          operacion: 'REPORTE',
          sede: sucursales.find((s) => s.id === cierre.idSucursal)?.nombre || 'N/A',
          monto: montoFormateado, // Formatear el monto según sea positivo o negativo
        };
      });
  }, [cierresFiltrados, sucursales, navigate]);

  // Los totales y la serie llegan calculados por el servidor sobre el mismo filtro que la página.
  // Sumar solo la página visible daría totales falsos.
  const totalesPorMedio: Record<number, number> = {};
  resumen.totalesPorMedio.forEach(({ idMedioPago, total }) => {
    totalesPorMedio[idMedioPago] = total;
  });
  const ingresosTotales = resumen.ingresosTotales;
  const seriesData = resumen.serieMontos;
  const movimientosChartData = {
    labels: seriesData.map((_, index) => String(index + 1)),
    datasets: [
      {
        label: 'Movimientos',
        data: seriesData,
        borderColor: '#D69E41',
        backgroundColor: '#D69E41',
        borderWidth: 2,
        pointRadius: 2,
        tension: 0,
      },
    ],
  };

  // El selector de medios de pago ordenaba el arreglo en el render y el resumen se mostraba en
  // ese mismo orden; se conserva el orden por id sin depender de la mutación del JSX.
  const mediosPagoResumen: MedioPagoResumen[] = [...mediosDePago]
    .sort((a, b) => a.id - b.id)
    .filter((medio) => medio.id !== 6) // no muestra el Sin Cargo
    .map((medio) => {
      const totalPorMedio = totalesPorMedio[medio.id] || 0;
      const iconSrc = PAYMENT_ICON_MAP[medio.id] || '';
      const displayName = medio.id === 5 ? 'Mercado Pago' : medio.medioPago;
      const montoFormateado =
        medio.medioPago.toLowerCase() === 'efectivo dolar'
          ? `U$D ${totalPorMedio.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`
          : `$${totalPorMedio.toLocaleString('es-AR', { minimumFractionDigits: 2 })}`;

      return {
        id: medio.id,
        iconSrc,
        displayName,
        alt: medio.medioPago,
        montoFormateado,
      };
    });

  const handlePageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const nextPage = Math.max(1, Math.min(totalPages, parseInt(e.target.value, 10) || 1));
    setPage(nextPage);
  };

  const handleGenerarReporte = async () => {
    try {
      const informeBlob = await generarInformeCajaCentral(fecha);
      const url = window.URL.createObjectURL(informeBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `informe_cierre_caja_central_${fecha}.xlsx`; // Nombre del archivo
      link.click();
      window.URL.revokeObjectURL(url); // Liberar memoria
      setMostrarPopup(false);
    } catch (error) {
      logError('Error al descargar el informe:', error);
    }
  };

  const handleMovimientosYcom = async () => {
    try {
      const fechaActual = new Date();
      const fechaArchivo = fechaActual.toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).replace(/[/:,]/g, '-').replace(/\s/g, '_');
      const informeBlob = await generarInformeMovimientosyCom(user?.role === ROLES.ADMIN ? 0 : (user?.usuarioData?.sucursalID || 0));
      const url = window.URL.createObjectURL(informeBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `MovimientosYComisiones_${fechaArchivo}.xlsx`; // Nombre del archivo
      link.click();
      window.URL.revokeObjectURL(url); // Liberar memoria
      setMostrarPopup(false);
    } catch (error) {
      logError('Error al descargar listado de movimientos:', error);
    }
  };

  return {
    mostrarPopup,
    setMostrarPopup,
    fecha,
    setFecha,
    filtro,
    setFiltro,
    filtroServidor,
    page,
    setPage,
    totalPages,
    handlePageChange,
    movimientos,
    totalMovimientos,
    resumen,
    mediosDePago,
    sucursales,
    error,
    cierresCaja,
    isLoading,
    notasSeleccionadas,
    verNotas,
    setVerNotas,
    handlerNotas,
    movimientosFiltradosTabla,
    cierresFiltradosTabla,
    totalesPorMedio,
    ingresosTotales,
    seriesData,
    movimientosChartData,
    mediosPagoResumen,
    handleGenerarReporte,
    handleMovimientosYcom,
  };
};

export default useCajaPanel;
