import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { ChangeEvent } from 'react';
import type { User } from '../utils/authContext';
import { ROLES } from '../utils/roles';
import type { MovimientoCaja } from '../models/MovimientoCaja';
import type { CierreCaja } from '../models/CierreCaja';
import type { MedioDePago } from '../models/MedioDePago';
import useCajaPanel from './useCajaPanel';
import iconoCobro from '../assets/icono-cobro.svg';
import iconoTarjeta from '../assets/icon-tarjeta.svg';
import imagenMercadoPago from '../assets/imagen-mercadoPago.png';

const cargarDatosCajaMock = vi.fn();
const generarInformeCajaCentralMock = vi.fn();
const generarInformeMovimientosyComMock = vi.fn();
const logErrorMock = vi.fn();

vi.mock('./useCargarDatosCaja', () => ({
  default: (...args: unknown[]) => cargarDatosCajaMock(...args),
}));

vi.mock('../services/cierreCajaService', () => ({
  generarInformeCajaCentral: (...args: unknown[]) => generarInformeCajaCentralMock(...args),
}));

vi.mock('../services/MovimientoCajaService', () => ({
  generarInformeMovimientosyCom: (...args: unknown[]) => generarInformeMovimientosyComMock(...args),
}));

vi.mock('../utils/logger', () => ({
  logError: (...args: unknown[]) => logErrorMock(...args),
}));

const GREEN_AMOUNT_CLASS =
  'w-full text-center text-[#005B4B] text-[16px] font-poppins font-semibold leading-[22.4px] break-words';
const BLACK_AMOUNT_CLASS =
  'w-full text-center text-[#000000] text-[16px] font-poppins font-semibold leading-[22.4px] break-words';
const GRAY_AMOUNT_CLASS =
  'w-full text-center text-gray-600 text-[16px] font-poppins font-semibold leading-[22.4px] break-words';

const NOW = new Date(2026, 11, 18, 12, 0, 0);

const adminUser: User = {
  name: 'Admin',
  role: ROLES.ADMIN,
  sucursal: 'Central',
  usuarioId: '1',
  usuarioData: {
    id: 1,
    userName: 'admin',
    nombre: 'Admin',
    apellido: 'User',
    rolId: 1,
    celular: '',
    sucursalID: 1,
  },
  permissions: [],
};

const branchUser: User = {
  ...adminUser,
  name: 'Caja',
  role: ROLES.CAJA,
  usuarioId: '7',
  usuarioData: {
    ...adminUser.usuarioData,
    id: 7,
    userName: 'caja',
    sucursalID: 7,
  },
};

const mediosDePago: MedioDePago[] = [
  { id: 1, medioPago: 'Efectivo Peso' },
  { id: 2, medioPago: 'Efectivo Dolar' },
  { id: 3, medioPago: 'Tarjeta de Débito' },
  { id: 4, medioPago: 'Tarjeta de Crédito' },
  { id: 5, medioPago: 'Transferencia' },
  { id: 6, medioPago: 'Sin Cargo' },
];

const sucursales = [
  { id: 1, nombre: 'Centro' },
  { id: 2, nombre: 'Sucursal' },
];

const movimiento = (overrides: Partial<MovimientoCaja> = {}): MovimientoCaja => ({
  idMedico: 0,
  idPaciente: 0,
  idTratamiento: 0,
  idProducto: 0,
  cantidadProducto: 0,
  idMedioPago: 1,
  monto: 0,
  tipoMovimiento: 'Cobro',
  fechaHora: NOW.toISOString(),
  idSucursal: 1,
  idCierreCaja: 1,
  cotizacionDolar: 0,
  ...overrides,
});

const cierre = (overrides: Partial<CierreCaja> = {}): CierreCaja => ({
  id: 1,
  fechaHora: NOW.toISOString(),
  montoEfectivo: 0,
  montoTarjetaCredito: 0,
  montoDebito: 0,
  montoTransferencia: 0,
  montoDolar: 0,
  totalEfectivo: 0,
  totalCuentaClinichm: 0,
  idSucursal: 1,
  totalRetiro: 0,
  ...overrides,
});

interface DatosCajaMock {
  movimientos?: MovimientoCaja[];
  totalMovimientos?: number;
  resumen?: {
    totalesPorMedio: Array<{ idMedioPago: number; total: number }>;
    ingresosTotales: number;
    serieMontos: number[];
  };
  mediosDePago?: MedioDePago[];
  sucursales?: { id: number; nombre: string }[];
  cierresCaja?: CierreCaja[];
  error?: string | null;
}

const mockDatos = (overrides: DatosCajaMock = {}) => {
  const datos = {
    movimientos: [],
    totalMovimientos: 0,
    resumen: { totalesPorMedio: [], ingresosTotales: 0, serieMontos: [] },
    mediosDePago: [],
    sucursales: [],
    cierresCaja: [],
    error: null,
    ...overrides,
  };
  cargarDatosCajaMock.mockReturnValue(datos);
  return datos;
};

const navigateMock = vi.fn();

const renderCajaPanel = (user: User | null = adminUser) =>
  renderHook(() => useCajaPanel({ user, navigate: navigateMock }));

const lastServerQuery = () => {
  const calls = cargarDatosCajaMock.mock.calls;
  return calls[calls.length - 1]?.[0];
};

const pageChangeEvent = (value: string) =>
  ({ target: { value } }) as unknown as ChangeEvent<HTMLInputElement>;

const originalCreateObjectURLDescriptor = Object.getOwnPropertyDescriptor(
  window.URL,
  'createObjectURL',
);
const originalRevokeObjectURLDescriptor = Object.getOwnPropertyDescriptor(
  window.URL,
  'revokeObjectURL',
);

const setupDownloadSpies = () => {
  const createObjectURL = vi.fn(() => 'blob:test-url');
  const revokeObjectURL = vi.fn();
  const clickedLinks: HTMLAnchorElement[] = [];
  const originalCreateElement = document.createElement.bind(document);

  Object.defineProperty(window.URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: createObjectURL,
  });
  Object.defineProperty(window.URL, 'revokeObjectURL', {
    configurable: true,
    writable: true,
    value: revokeObjectURL,
  });

  vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
    const element = originalCreateElement(tagName);
    if (tagName === 'a') {
      clickedLinks.push(element as HTMLAnchorElement);
    }
    return element;
  });

  const clickSpy = vi
    .spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementation(() => {});

  return { createObjectURL, revokeObjectURL, clickedLinks, clickSpy };
};

const expectedReportTimestamp = () =>
  new Date(2026, 11, 18, 12, 0, 0)
    .toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
    .replace(/[/:,]/g, '-')
    .replace(/\s/g, '_');

describe('useCajaPanel', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    cargarDatosCajaMock.mockReset();
    generarInformeCajaCentralMock.mockReset();
    generarInformeMovimientosyComMock.mockReset();
    logErrorMock.mockReset();
    navigateMock.mockReset();
    mockDatos();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    if (originalCreateObjectURLDescriptor) {
      Object.defineProperty(window.URL, 'createObjectURL', originalCreateObjectURLDescriptor);
    } else {
      Reflect.deleteProperty(window.URL, 'createObjectURL');
    }
    if (originalRevokeObjectURLDescriptor) {
      Object.defineProperty(window.URL, 'revokeObjectURL', originalRevokeObjectURLDescriptor);
    } else {
      Reflect.deleteProperty(window.URL, 'revokeObjectURL');
    }
  });

  it('maps the default filter state to the server query', () => {
    const { result } = renderCajaPanel();

    expect(result.current.filtro).toEqual({
      mes: 'este-mes',
      tipoMovimiento: 'todos-los-movimientos',
      medioPago: 'todos',
      sucursal: 'todos',
    });
    expect(lastServerQuery()).toStrictEqual({
      mes: undefined,
      tipoMovimiento: undefined,
      medioPago: undefined,
      sucursal: undefined,
      page: 1,
    });
    expect(result.current.page).toBe(1);
    expect(result.current.totalPages).toBe(1);
    expect(result.current.isLoading).toBe(true);
    expect(result.current.error).toBeNull();
    expect(result.current.fecha).toBe(new Date().toISOString().split('T')[0]);
    expect(result.current.mostrarPopup).toBe(false);
    expect(result.current.notasSeleccionadas).toBeNull();
    expect(result.current.verNotas).toBe(false);
  });

  it('uses the non-admin user branch as the initial filter and maps every filter value', () => {
    const { result } = renderCajaPanel(branchUser);

    expect(result.current.filtro.sucursal).toBe('7');
    expect(lastServerQuery()).toStrictEqual({
      mes: undefined,
      tipoMovimiento: undefined,
      medioPago: undefined,
      sucursal: 7,
      page: 1,
    });

    act(() => {
      result.current.setFiltro({
        mes: '3',
        tipoMovimiento: 'cobro',
        medioPago: '5',
        sucursal: '7',
      });
    });

    expect(lastServerQuery()).toStrictEqual({
      mes: 3,
      tipoMovimiento: 'cobro',
      medioPago: 5,
      sucursal: 7,
      page: 1,
    });

    act(() => {
      result.current.setFiltro({
        mes: 'este-mes',
        tipoMovimiento: 'todos-los-movimientos',
        medioPago: 'todos',
        sucursal: 'todos',
      });
    });

    expect(lastServerQuery()).toStrictEqual({
      mes: undefined,
      tipoMovimiento: undefined,
      medioPago: undefined,
      sucursal: undefined,
      page: 1,
    });
  });

  it('resets to page 1 when any filter changes', () => {
    mockDatos({ totalMovimientos: 100 });
    const { result } = renderCajaPanel();

    act(() => {
      result.current.handlePageChange(pageChangeEvent('3'));
    });
    expect(result.current.page).toBe(3);
    expect(lastServerQuery()).toStrictEqual({
      mes: undefined,
      tipoMovimiento: undefined,
      medioPago: undefined,
      sucursal: undefined,
      page: 3,
    });

    act(() => {
      result.current.setFiltro({ ...result.current.filtro, mes: '4' });
    });

    expect(result.current.page).toBe(1);
    expect(lastServerQuery()).toStrictEqual({
      mes: 4,
      tipoMovimiento: undefined,
      medioPago: undefined,
      sucursal: undefined,
      page: 1,
    });
  });

  it('clamps page input changes between 1 and totalPages', () => {
    mockDatos({ totalMovimientos: 100 });
    const { result } = renderCajaPanel();

    expect(result.current.totalPages).toBe(4);

    act(() => {
      result.current.handlePageChange(pageChangeEvent('3'));
    });
    expect(result.current.page).toBe(3);

    act(() => {
      result.current.handlePageChange(pageChangeEvent('99'));
    });
    expect(result.current.page).toBe(4);

    act(() => {
      result.current.handlePageChange(pageChangeEvent('0'));
    });
    expect(result.current.page).toBe(1);

    act(() => {
      result.current.handlePageChange(pageChangeEvent('abc'));
    });
    expect(result.current.page).toBe(1);

    act(() => {
      result.current.handlePageChange(pageChangeEvent(''));
    });
    expect(result.current.page).toBe(1);

    act(() => {
      result.current.handlePageChange(pageChangeEvent('-5'));
    });
    expect(result.current.page).toBe(1);
  });

  it('computes total pages with PAGE_SIZE 25 and never below 1', () => {
    mockDatos({ totalMovimientos: 0 });
    const { result, rerender } = renderCajaPanel();

    expect(result.current.totalPages).toBe(1);

    mockDatos({ totalMovimientos: 25 });
    rerender();
    expect(result.current.totalPages).toBe(1);

    mockDatos({ totalMovimientos: 26 });
    rerender();
    expect(result.current.totalPages).toBe(2);

    mockDatos({ totalMovimientos: 50 });
    rerender();
    expect(result.current.totalPages).toBe(2);

    mockDatos({ totalMovimientos: 51 });
    rerender();
    expect(result.current.totalPages).toBe(3);
  });

  it('derives movement table rows with sorting, formatting, icons and notes', () => {
    const dayMs = 24 * 60 * 60 * 1000;
    const movimientos = [
      movimiento({ id: 1, idMedioPago: 2, tipoMovimiento: 'Cobro', monto: 1234.5, idSucursal: 1, notas: 'Nota 1' }),
      movimiento({ id: 2, idMedioPago: 6, tipoMovimiento: 'Cobro', monto: 100, fechaHora: new Date(NOW.getTime() - 2 * dayMs).toISOString(), idSucursal: 2, notas: '' }),
      movimiento({ id: 3, idMedioPago: 1, tipoMovimiento: 'Retiro', monto: 250.5, fechaHora: new Date(NOW.getTime() - dayMs).toISOString(), idSucursal: 99 }),
      movimiento({ id: 4, idMedioPago: 3, tipoMovimiento: 'VUELTO', monto: -80, fechaHora: new Date(NOW.getTime() + dayMs).toISOString() }),
      movimiento({ id: 5, idMedioPago: 4, tipoMovimiento: 'Cobro', monto: 50, fechaHora: new Date(NOW.getTime() - 3 * dayMs).toISOString() }),
      movimiento({ id: 6, idMedioPago: 5, tipoMovimiento: 'Cobro', monto: 75, fechaHora: new Date(NOW.getTime() - 4 * dayMs).toISOString() }),
      movimiento({ id: 7, idMedioPago: 99, tipoMovimiento: 'Cobro', monto: 10, fechaHora: new Date(NOW.getTime() - 5 * dayMs).toISOString(), idSucursal: 99 }),
    ];
    mockDatos({ movimientos, mediosDePago, sucursales });

    const { result } = renderCajaPanel();
    const rows = result.current.movimientosFiltradosTabla;

    expect(movimientos.map((mov) => mov.id)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(rows.map((row) => row.operacion)).toEqual(['VUELTO', 'Cobro', 'Retiro', 'Cobro', 'Cobro', 'Cobro', 'Cobro']);

    expect(rows[0]).toMatchObject({
      movimiento: { iconSrc: iconoTarjeta, medioPagoNombre: 'Tarjeta de Débito' },
      operacion: 'VUELTO',
      sede: 'Centro',
      monto: { className: BLACK_AMOUNT_CLASS, text: '-80,00', textoDias: 'hoy' },
      notas: null,
    });

    expect(rows[1]).toMatchObject({
      movimiento: { iconSrc: iconoCobro, medioPagoNombre: 'Efectivo Dolar' },
      operacion: 'Cobro',
      sede: 'Centro',
      monto: { className: GREEN_AMOUNT_CLASS, text: 'U$D 1.234,50', textoDias: 'hace 1d' },
      notas: { id: 1, texto: 'Nota 1' },
    });
    expect(typeof rows[1].notas?.onClick).toBe('function');

    expect(rows[2]).toMatchObject({
      movimiento: { iconSrc: iconoCobro, medioPagoNombre: 'Efectivo Peso' },
      operacion: 'Retiro',
      sede: 'N/A',
      monto: { className: BLACK_AMOUNT_CLASS, text: '-250,50', textoDias: 'hace 2d' },
      notas: null,
    });

    expect(rows[3]).toMatchObject({
      movimiento: { iconSrc: iconoCobro, medioPagoNombre: 'Sin Cargo' },
      operacion: 'Cobro',
      sede: 'Sucursal',
      monto: { className: GRAY_AMOUNT_CLASS, text: '$100,00', textoDias: 'hace 3d' },
      notas: null,
    });

    expect(rows[4]).toMatchObject({
      movimiento: { iconSrc: iconoTarjeta, medioPagoNombre: 'Tarjeta de Crédito' },
      operacion: 'Cobro',
      sede: 'Centro',
      monto: { className: GREEN_AMOUNT_CLASS, text: '+50,00', textoDias: 'hace 4d' },
      notas: null,
    });

    expect(rows[5]).toMatchObject({
      movimiento: { iconSrc: imagenMercadoPago, medioPagoNombre: 'Transferencia' },
      operacion: 'Cobro',
      sede: 'Centro',
      monto: { className: GREEN_AMOUNT_CLASS, text: '+75,00', textoDias: 'hace 5d' },
      notas: null,
    });

    expect(rows[6]).toMatchObject({
      movimiento: { iconSrc: '', medioPagoNombre: 'N/A' },
      operacion: 'Cobro',
      sede: 'N/A',
      monto: { className: GREEN_AMOUNT_CLASS, text: '+10,00', textoDias: 'hace 6d' },
      notas: null,
    });
  });

  it('derives totals by payment method, income totals and chart data', () => {
    mockDatos({
      mediosDePago,
      resumen: {
        totalesPorMedio: [
          { idMedioPago: 1, total: 1500.5 },
          { idMedioPago: 2, total: 200 },
          { idMedioPago: 5, total: 75.25 },
          { idMedioPago: 6, total: 999 },
        ],
        ingresosTotales: 12345.67,
        serieMontos: [10, 20, 30],
      },
    });

    const { result } = renderCajaPanel();

    expect(result.current.totalesPorMedio).toEqual({
      1: 1500.5,
      2: 200,
      5: 75.25,
      6: 999,
    });
    expect(result.current.ingresosTotales).toBe(12345.67);
    expect(result.current.seriesData).toEqual([10, 20, 30]);
    expect(result.current.movimientosChartData).toEqual({
      labels: ['1', '2', '3'],
      datasets: [
        {
          label: 'Movimientos',
          data: [10, 20, 30],
          borderColor: '#D69E41',
          backgroundColor: '#D69E41',
          borderWidth: 2,
          pointRadius: 2,
          tension: 0,
        },
      ],
    });
  });

  it('derives the payment method summary with sorted icons, names and formatted amounts', () => {
    const reversedMedios = [...mediosDePago].reverse();
    mockDatos({
      mediosDePago: reversedMedios,
      resumen: {
        totalesPorMedio: [
          { idMedioPago: 1, total: 100.5 },
          { idMedioPago: 2, total: 50 },
          { idMedioPago: 5, total: 75.25 },
          { idMedioPago: 6, total: 999 },
        ],
        ingresosTotales: 225.75,
        serieMontos: [],
      },
    });

    const { result } = renderCajaPanel();

    expect(result.current.mediosPagoResumen).toEqual([
      {
        id: 1,
        iconSrc: iconoCobro,
        displayName: 'Efectivo Peso',
        alt: 'Efectivo Peso',
        montoFormateado: '$100,50',
      },
      {
        id: 2,
        iconSrc: iconoCobro,
        displayName: 'Efectivo Dolar',
        alt: 'Efectivo Dolar',
        montoFormateado: 'U$D 50,00',
      },
      {
        id: 3,
        iconSrc: iconoTarjeta,
        displayName: 'Tarjeta de Débito',
        alt: 'Tarjeta de Débito',
        montoFormateado: '$0,00',
      },
      {
        id: 4,
        iconSrc: iconoTarjeta,
        displayName: 'Tarjeta de Crédito',
        alt: 'Tarjeta de Crédito',
        montoFormateado: '$0,00',
      },
      {
        id: 5,
        iconSrc: imagenMercadoPago,
        displayName: 'Mercado Pago',
        alt: 'Transferencia',
        montoFormateado: '$75,25',
      },
    ]);
  });

  it('filters cierres by month and branch and derives formatted rows with navigation', () => {
    const dayMs = 24 * 60 * 60 * 1000;
    const cierres = [
      cierre({ id: 11, fechaHora: NOW.toISOString(), montoEfectivo: 1234.5, idSucursal: 1 }),
      cierre({ id: 12, fechaHora: new Date(NOW.getTime() - 2 * dayMs).toISOString(), montoEfectivo: -50, idSucursal: 2 }),
      cierre({ id: 13, fechaHora: new Date(2026, 10, 20, 12, 0, 0).toISOString(), montoEfectivo: 0, idSucursal: 1 }),
      cierre({ id: 14, fechaHora: new Date(NOW.getTime() - dayMs).toISOString(), montoEfectivo: 10, idSucursal: 99 }),
    ];
    mockDatos({ cierresCaja: cierres, sucursales });

    const { result } = renderCajaPanel();
    const rows = result.current.cierresFiltradosTabla;

    expect(rows.map((row) => row.cierre.id)).toEqual([11, 14, 12, 13]);

    expect(rows[0]).toMatchObject({
      cierre: { id: 11, fechaSinHora: new Date(cierres[0].fechaHora).toLocaleDateString() },
      operacion: 'REPORTE',
      sede: 'Centro',
      monto: { className: GREEN_AMOUNT_CLASS, text: '+$1.234,50', textoDias: 'hace 0d' },
    });

    expect(rows[1]).toMatchObject({
      cierre: { id: 14 },
      operacion: 'REPORTE',
      sede: 'N/A',
      monto: { className: GREEN_AMOUNT_CLASS, text: '+$10,00', textoDias: 'hace 1d' },
    });

    expect(rows[2]).toMatchObject({
      cierre: { id: 12 },
      operacion: 'REPORTE',
      sede: 'Sucursal',
      monto: { className: BLACK_AMOUNT_CLASS, text: '-$50,00', textoDias: 'hace 2d' },
    });

    expect(rows[3]).toMatchObject({
      cierre: { id: 13 },
      operacion: 'REPORTE',
      sede: 'Centro',
      monto: { className: GREEN_AMOUNT_CLASS, text: '+$0,00', textoDias: 'hace 28d' },
    });

    rows[0].cierre.onClick();
    expect(navigateMock).toHaveBeenCalledWith('/cierre-de-caja?id=11');

    act(() => {
      result.current.setFiltro({ ...result.current.filtro, mes: '12' });
    });
    expect(result.current.cierresFiltradosTabla.map((row) => row.cierre.id)).toEqual([11, 14, 12]);

    act(() => {
      result.current.setFiltro({ ...result.current.filtro, mes: 'este-mes', sucursal: '2' });
    });
    expect(result.current.cierresFiltradosTabla.map((row) => row.cierre.id)).toEqual([12]);

    act(() => {
      result.current.setFiltro({ ...result.current.filtro, mes: '11', sucursal: '1' });
    });
    expect(result.current.cierresFiltradosTabla.map((row) => row.cierre.id)).toEqual([13]);
  });

  it('opens and closes notes for the selected movement', () => {
    const { result } = renderCajaPanel();

    act(() => {
      result.current.handlerNotas(1, 'Nota 1');
    });
    expect(result.current.notasSeleccionadas).toEqual({ id: 1, notas: 'Nota 1' });
    expect(result.current.verNotas).toBe(true);

    act(() => {
      result.current.handlerNotas(2, 'Nota 2');
    });
    expect(result.current.notasSeleccionadas).toEqual({ id: 2, notas: 'Nota 2' });
    expect(result.current.verNotas).toBe(true);

    act(() => {
      result.current.handlerNotas(2, 'Nota 2');
    });
    expect(result.current.notasSeleccionadas).toBeNull();
    expect(result.current.verNotas).toBe(false);

    act(() => {
      result.current.handlerNotas(3, 'Nota 3');
      result.current.setVerNotas(false);
    });
    expect(result.current.notasSeleccionadas).toEqual({ id: 3, notas: 'Nota 3' });
    expect(result.current.verNotas).toBe(false);
  });

  it('wires a movement notes row click to the notes handler', () => {
    const movimientos = [
      movimiento({ id: 9, idMedioPago: 1, notas: 'Nota desde fila' }),
    ];
    mockDatos({ movimientos, mediosDePago, sucursales });

    const { result } = renderCajaPanel();
    const notas = result.current.movimientosFiltradosTabla[0].notas;

    expect(notas).not.toBeNull();
    act(() => {
      notas?.onClick();
    });

    expect(result.current.notasSeleccionadas).toEqual({ id: 9, notas: 'Nota desde fila' });
    expect(result.current.verNotas).toBe(true);
  });

  it('passes through the loading and error state', () => {
    mockDatos({ movimientos: [], cierresCaja: [], error: 'boom' });
    const { result, rerender } = renderCajaPanel();

    expect(result.current.error).toBe('boom');
    expect(result.current.isLoading).toBe(true);

    mockDatos({
      movimientos: [movimiento()],
      cierresCaja: [],
      error: null,
    });
    rerender();
    expect(result.current.isLoading).toBe(false);

    mockDatos({
      movimientos: [],
      cierresCaja: [cierre()],
      error: null,
    });
    rerender();
    expect(result.current.isLoading).toBe(false);
  });

  it('updates the selected report date', () => {
    const { result } = renderCajaPanel();

    act(() => {
      result.current.setFecha('2026-01-05');
      result.current.setMostrarPopup(true);
    });

    expect(result.current.fecha).toBe('2026-01-05');
    expect(result.current.mostrarPopup).toBe(true);

    act(() => {
      result.current.setMostrarPopup(false);
    });
    expect(result.current.mostrarPopup).toBe(false);
  });

  it('downloads the central report, revokes the blob URL and closes the popup', async () => {
    const blob = new Blob(['central']);
    generarInformeCajaCentralMock.mockResolvedValue(blob);
    const { result } = renderCajaPanel();

    act(() => {
      result.current.setFecha('2026-12-10');
      result.current.setMostrarPopup(true);
    });

    const { createObjectURL, revokeObjectURL, clickedLinks, clickSpy } = setupDownloadSpies();

    await act(async () => {
      await result.current.handleGenerarReporte();
    });

    expect(generarInformeCajaCentralMock).toHaveBeenCalledWith('2026-12-10');
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clickedLinks).toHaveLength(1);
    expect(clickedLinks[0].getAttribute('href')).toBe('blob:test-url');
    expect(clickedLinks[0].download).toBe('informe_cierre_caja_central_2026-12-10.xlsx');
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-url');
    expect(result.current.mostrarPopup).toBe(false);
  });

  it('logs central report download errors without closing the popup', async () => {
    const error = new Error('central failed');
    generarInformeCajaCentralMock.mockRejectedValue(error);
    const { result } = renderCajaPanel();

    act(() => {
      result.current.setMostrarPopup(true);
    });

    const { createObjectURL, revokeObjectURL, clickSpy } = setupDownloadSpies();

    await act(async () => {
      await result.current.handleGenerarReporte();
    });

    expect(logErrorMock).toHaveBeenCalledWith('Error al descargar el informe:', error);
    expect(createObjectURL).not.toHaveBeenCalled();
    expect(revokeObjectURL).not.toHaveBeenCalled();
    expect(clickSpy).not.toHaveBeenCalled();
    expect(result.current.mostrarPopup).toBe(true);
  });

  it('downloads the movements and commissions report for an admin user', async () => {
    const blob = new Blob(['movimientos']);
    generarInformeMovimientosyComMock.mockResolvedValue(blob);
    const { result } = renderCajaPanel(adminUser);

    act(() => {
      result.current.setMostrarPopup(true);
    });

    const { createObjectURL, revokeObjectURL, clickedLinks, clickSpy } = setupDownloadSpies();

    await act(async () => {
      await result.current.handleMovimientosYcom();
    });

    expect(generarInformeMovimientosyComMock).toHaveBeenCalledWith(0);
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clickedLinks).toHaveLength(1);
    expect(clickedLinks[0].getAttribute('href')).toBe('blob:test-url');
    expect(clickedLinks[0].download).toBe(
      `MovimientosYComisiones_${expectedReportTimestamp()}.xlsx`,
    );
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:test-url');
    expect(result.current.mostrarPopup).toBe(false);
  });

  it('downloads the movements and commissions report for the user branch', async () => {
    const blob = new Blob(['movimientos']);
    generarInformeMovimientosyComMock.mockResolvedValue(blob);
    const { result } = renderCajaPanel(branchUser);

    const { createObjectURL } = setupDownloadSpies();

    await act(async () => {
      await result.current.handleMovimientosYcom();
    });

    expect(generarInformeMovimientosyComMock).toHaveBeenCalledWith(7);
    expect(createObjectURL).toHaveBeenCalledWith(blob);
  });

  it('logs movements report download errors without closing the popup', async () => {
    const error = new Error('movements failed');
    generarInformeMovimientosyComMock.mockRejectedValue(error);
    const { result } = renderCajaPanel(adminUser);

    act(() => {
      result.current.setMostrarPopup(true);
    });

    const { createObjectURL, revokeObjectURL, clickSpy } = setupDownloadSpies();

    await act(async () => {
      await result.current.handleMovimientosYcom();
    });

    expect(logErrorMock).toHaveBeenCalledWith('Error al descargar listado de movimientos:', error);
    expect(createObjectURL).not.toHaveBeenCalled();
    expect(revokeObjectURL).not.toHaveBeenCalled();
    expect(clickSpy).not.toHaveBeenCalled();
    expect(result.current.mostrarPopup).toBe(true);
  });
});
