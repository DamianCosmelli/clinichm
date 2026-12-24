import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import useContenedorDatosCaja, { type UseContenedorDatosCajaProps } from './useContenedorDatosCaja';
import { AuthContext, type User } from '../utils/authContext';
import { ROLES } from '../utils/roles';
import type { Usuario } from '../models/Usuario';

const tratamientoBase = [
  { id: 1, nombreTratamiento: 'Limpieza', precioEfectivo: 100, precioOtrosMediosDePago: 150 },
  { id: 2, nombreTratamiento: 'Blanqueamiento', precioEfectivo: 200, precioOtrosMediosDePago: 250 },
];

const productosBase = [
  { id: 11, nombre: 'Toxina' },
  { id: 12, nombre: 'Ácido' },
];

const mediosDePagoBase = [
  { id: 1, medioPago: 'Efectivo' },
  { id: 2, medioPago: 'Efectivo Dolar' },
  { id: 3, medioPago: 'Tarjeta De Credito' },
  { id: 4, medioPago: 'Tarjeta De Debito' },
  { id: 5, medioPago: 'Transferencia' },
  { id: 6, medioPago: 'Sin Cargo' },
];

const usuarioAdmin: User = {
  name: 'Admin',
  role: ROLES.ADMIN,
  sucursal: 'Centro',
  usuarioId: '1',
  usuarioData: {
    id: 1,
    userName: 'admin',
    nombre: 'Admin',
    apellido: 'Prueba',
    rolId: 1,
    celular: '000',
    sucursalID: 1,
  } satisfies Usuario,
  permissions: [],
};

const crearWrapper = (user: User | null) => {
  const value = {
    user,
    login: async () => false,
    logout: async () => {},
    isAuthorized: () => false,
  };

  const Wrapper = ({ children }: { children: ReactNode }) => (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );

  return Wrapper;
};

const crearProps = (
  overrides: Partial<UseContenedorDatosCajaProps> = {},
): UseContenedorDatosCajaProps => ({
  mediosDePago: mediosDePagoBase,
  tratamientos: tratamientoBase,
  productos: productosBase,
  medioDePagoSeleccionado: undefined,
  tratamientoSeleccionado: undefined,
  productoSeleccionado: undefined,
  cantidad: 1,
  voucher: undefined,
  cotizacionDolar: null,
  setCotizacionDolar: vi.fn(),
  sucursalSeleccionada: 'Centro',
  setSucursalSeleccionada: vi.fn(),
  setTotal: vi.fn(),
  setVuelto: vi.fn(),
  setMedioDePagoListado: vi.fn(),
  setTratamientosListado: vi.fn(),
  setProductosListado: vi.fn(),
  ...overrides,
});

const renderHookAdmin = (initialProps = crearProps()) =>
  renderHook((props: UseContenedorDatosCajaProps) => useContenedorDatosCaja(props), {
    initialProps,
    wrapper: crearWrapper(usuarioAdmin),
  });

describe('useContenedorDatosCaja', () => {
  it('allows multiple card payments but rejects duplicate non-card means by name', () => {
    const { result, rerender } = renderHookAdmin(crearProps({ medioDePagoSeleccionado: 'Efectivo' }));

    act(() => result.current.agregarPago());
    expect(result.current.pagos).toEqual([{ id: 1, medio: 'Efectivo', monto: 0 }]);
    expect(result.current.mostrarTablaPagos).toBe(true);

    rerender(crearProps({ medioDePagoSeleccionado: 'Efectivo' }));
    act(() => result.current.agregarPago());
    expect(result.current.pagos).toHaveLength(1);

    rerender(crearProps({ medioDePagoSeleccionado: 'Tarjeta De Credito' }));
    act(() => result.current.agregarPago());
    act(() => result.current.agregarPago());
    expect(result.current.pagos).toEqual([
      { id: 1, medio: 'Efectivo', monto: 0 },
      { id: 3, medio: 'Tarjeta De Credito', monto: 0 },
      { id: 3, medio: 'Tarjeta De Credito', monto: 0 },
    ]);

    rerender(crearProps({ medioDePagoSeleccionado: 'Tarjeta De Debito' }));
    act(() => result.current.agregarPago());
    act(() => result.current.agregarPago());
    expect(result.current.pagos.filter((pago) => pago.medio === 'Tarjeta De Debito')).toHaveLength(2);

    rerender(crearProps({ medioDePagoSeleccionado: 'Transferencia' }));
    act(() => result.current.agregarPago());
    act(() => result.current.agregarPago());
    expect(result.current.pagos.filter((pago) => pago.medio === 'Transferencia')).toHaveLength(1);
  });

  it('keeps Sin Cargo exclusive with every other means and initializes its amount to the discounted total', () => {
    const props = crearProps({ tratamientoSeleccionado: 'Limpieza', voucher: 20 });
    const { result, rerender } = renderHookAdmin(props);

    act(() => result.current.agregarTratamiento());
    expect(result.current.totalConDescuento).toBe(80);

    rerender({ ...props, medioDePagoSeleccionado: 'Sin Cargo' });
    act(() => result.current.agregarPago());
    expect(result.current.pagos).toEqual([{ id: 6, medio: 'Sin Cargo', monto: 80 }]);

    rerender({ ...props, medioDePagoSeleccionado: 'Efectivo' });
    act(() => result.current.agregarPago());
    expect(result.current.pagos).toEqual([{ id: 6, medio: 'Sin Cargo', monto: 80 }]);

    act(() => result.current.eliminarPago(0));
    expect(result.current.pagos).toEqual([]);

    rerender({ ...props, medioDePagoSeleccionado: 'Efectivo' });
    act(() => result.current.agregarPago());
    expect(result.current.pagos).toEqual([{ id: 1, medio: 'Efectivo', monto: 0 }]);

    rerender({ ...props, medioDePagoSeleccionado: 'Sin Cargo' });
    act(() => result.current.agregarPago());
    expect(result.current.pagos).toEqual([{ id: 1, medio: 'Efectivo', monto: 0 }]);
  });

  it('fixes the dollar quote when Efectivo Dolar is added and converts with that fixed quote', () => {
    const props = crearProps({
      tratamientoSeleccionado: 'Limpieza',
      cotizacionDolar: 1000,
      medioDePagoSeleccionado: 'Efectivo Dolar',
    });
    const { result, rerender } = renderHookAdmin(props);

    act(() => result.current.agregarTratamiento());
    act(() => result.current.agregarPago());
    expect(result.current.cotizacionDolarFija).toBe(1000);
    expect(result.current.pagos).toEqual([
      { id: 2, medio: 'Efectivo Dolar', monto: 0 },
      // El pago en dólares se expresa en su moneda: el total convertido usa la cotización fija.
    ]);

    act(() => result.current.actualizarMonto(0, 10));
    expect(result.current.totalPagos).toBe(10000);

    rerender({ ...props, cotizacionDolar: 2000 });
    expect(result.current.cotizacionDolarFija).toBe(1000);
    expect(result.current.totalPagos).toBe(10000);
  });

  it('does not fix a dollar quote when none is available on add', () => {
    const { result, rerender } = renderHookAdmin(
      crearProps({ cotizacionDolar: null, medioDePagoSeleccionado: 'Efectivo Dolar' }),
    );

    act(() => result.current.agregarPago());
    expect(result.current.cotizacionDolarFija).toBeNull();

    act(() => result.current.actualizarMonto(0, 10));
    expect(result.current.totalPagos).toBe(10);

    rerender(crearProps({ cotizacionDolar: 1500, medioDePagoSeleccionado: 'Efectivo Dolar' }));
    expect(result.current.cotizacionDolarFija).toBeNull();
    expect(result.current.totalPagos).toBe(10);
  });

  it('uses card prices for Tarjeta De Credito and Tarjeta De Debito, cash prices otherwise, and subtracts the voucher', () => {
    const props = crearProps({
      tratamientoSeleccionado: 'Limpieza',
      voucher: 50,
      medioDePagoSeleccionado: 'Tarjeta De Credito',
    });
    const { result, rerender } = renderHookAdmin(props);

    act(() => result.current.agregarTratamiento());
    rerender({ ...props, tratamientoSeleccionado: 'Blanqueamiento' });
    act(() => result.current.agregarTratamiento());
    expect(result.current.totalConDescuento).toBe(300 - 50);

    rerender({ ...props, tratamientoSeleccionado: 'Blanqueamiento', medioDePagoSeleccionado: 'Tarjeta De Credito' });
    act(() => result.current.agregarPago());
    expect(result.current.totalConDescuento).toBe(400 - 50);

    rerender({ ...props, tratamientoSeleccionado: 'Blanqueamiento', medioDePagoSeleccionado: 'Tarjeta De Debito' });
    act(() => result.current.agregarPago());
    expect(result.current.totalConDescuento).toBe(400 - 50);

    act(() => result.current.eliminarPago(0));
    act(() => result.current.eliminarPago(0));
    expect(result.current.totalConDescuento).toBe(300 - 50);

    rerender({ ...props, tratamientoSeleccionado: 'Blanqueamiento', medioDePagoSeleccionado: 'Transferencia' });
    act(() => result.current.agregarPago());
    expect(result.current.totalConDescuento).toBe(300 - 50);
  });

  it('calculates the change when payments exceed the total and zero otherwise', () => {
    const props = crearProps({
      tratamientoSeleccionado: 'Limpieza',
      voucher: 50,
      medioDePagoSeleccionado: 'Efectivo',
    });
    const { result } = renderHookAdmin(props);

    act(() => result.current.agregarTratamiento());
    expect(result.current.totalConDescuento).toBe(50);
    expect(result.current.diferenciaTotal).toBe(50);
    expect(result.current.vueltoCalculado).toBe('0.00');

    act(() => result.current.agregarPago());
    act(() => result.current.actualizarMonto(0, 80));
    expect(result.current.totalPagos).toBe(80);
    expect(result.current.diferenciaTotal).toBe(-30);
    expect(result.current.vueltoCalculado).toBe('30.00');

    act(() => result.current.actualizarMonto(0, 50));
    expect(result.current.diferenciaTotal).toBe(0);
    expect(result.current.vueltoCalculado).toBe('0.00');
  });

  it('keeps the Sin Cargo amount synchronized when the discounted total changes', () => {
    const props = crearProps({
      tratamientoSeleccionado: 'Limpieza',
      voucher: 20,
      medioDePagoSeleccionado: 'Sin Cargo',
    });
    const { result, rerender } = renderHookAdmin(props);

    act(() => result.current.agregarTratamiento());
    act(() => result.current.agregarPago());
    expect(result.current.pagos).toEqual([{ id: 6, medio: 'Sin Cargo', monto: 80 }]);

    rerender({ ...props, voucher: 30 });
    expect(result.current.pagos).toEqual([{ id: 6, medio: 'Sin Cargo', monto: 70 }]);

    rerender({ ...props, tratamientoSeleccionado: 'Blanqueamiento', voucher: 30 });
    act(() => result.current.agregarTratamiento());
    expect(result.current.totalConDescuento).toBe(270);
    expect(result.current.pagos).toEqual([{ id: 6, medio: 'Sin Cargo', monto: 270 }]);
  });

  it('synchronizes parent lists and totals with treatments, products and payments', () => {
    const props = crearProps({ tratamientoSeleccionado: 'Limpieza', productoSeleccionado: 'Toxina', cantidad: 3 });
    const { result, rerender } = renderHookAdmin(props);

    expect(props.setMedioDePagoListado).toHaveBeenLastCalledWith([]);
    expect(props.setTratamientosListado).toHaveBeenLastCalledWith([]);
    expect(props.setProductosListado).toHaveBeenLastCalledWith([]);
    expect(props.setTotal).toHaveBeenLastCalledWith(0);
    expect(props.setVuelto).toHaveBeenLastCalledWith(0);

    act(() => result.current.agregarTratamiento());
    expect(props.setTratamientosListado).toHaveBeenLastCalledWith([
      { tratamientoId: 1, nombre: 'Limpieza', conComision: true },
    ]);
    expect(props.setTotal).toHaveBeenLastCalledWith(100);

    act(() => result.current.actualizarConComision(0, false));
    expect(props.setTratamientosListado).toHaveBeenLastCalledWith([
      { tratamientoId: 1, nombre: 'Limpieza', conComision: false },
    ]);

    act(() => result.current.agregarProducto());
    expect(props.setProductosListado).toHaveBeenLastCalledWith([
      { productoId: 11, nombre: 'Toxina', cantidad: 3 },
    ]);
    act(() => result.current.agregarProducto());
    expect(result.current.productosSeleccionados).toHaveLength(1);

    act(() => result.current.actualizarCantidadProducto(0, 5));
    expect(props.setProductosListado).toHaveBeenLastCalledWith([
      { productoId: 11, nombre: 'Toxina', cantidad: 5 },
    ]);

    rerender({ ...props, medioDePagoSeleccionado: 'Efectivo' });
    act(() => result.current.agregarPago());
    expect(props.setMedioDePagoListado).toHaveBeenLastCalledWith([
      { id: 1, medio: 'Efectivo', monto: 0 },
    ]);
    act(() => result.current.actualizarMonto(0, 130));
    expect(props.setMedioDePagoListado).toHaveBeenLastCalledWith([
      { id: 1, medio: 'Efectivo', monto: 130 },
    ]);
    expect(props.setVuelto).toHaveBeenLastCalledWith(30);

    act(() => result.current.eliminarTratamiento(0));
    expect(props.setTratamientosListado).toHaveBeenLastCalledWith([]);
    act(() => result.current.eliminarProducto(0));
    expect(props.setProductosListado).toHaveBeenLastCalledWith([]);
    act(() => result.current.eliminarPago(0));
    expect(props.setMedioDePagoListado).toHaveBeenLastCalledWith([]);
  });

  it('updates the fixed dollar quote from the input value and reports it to the parent', () => {
    const setCotizacionDolar = vi.fn();
    const { result } = renderHookAdmin(crearProps({ setCotizacionDolar }));

    act(() => result.current.cambiarCotizacionDolar('$1500,50'));
    expect(result.current.cotizacionDolarFija).toBe(1500.5);
    expect(setCotizacionDolar).toHaveBeenCalledWith(1500.5);

    setCotizacionDolar.mockClear();
    act(() => result.current.cambiarCotizacionDolar('sin numero'));
    expect(result.current.cotizacionDolarFija).toBe(1500.5);
    expect(setCotizacionDolar).not.toHaveBeenCalled();
  });

  it('assigns the user branch by default only for non-admin users without a selected branch', () => {
    const usuarioCaja: User = { ...usuarioAdmin, role: ROLES.CAJA, sucursal: 'Flores' };
    const setSucursalSeleccionada = vi.fn();

    renderHook(
      (props: UseContenedorDatosCajaProps) => useContenedorDatosCaja(props),
      {
        initialProps: crearProps({ sucursalSeleccionada: undefined, setSucursalSeleccionada }),
        wrapper: crearWrapper(usuarioCaja),
      },
    );
    expect(setSucursalSeleccionada).toHaveBeenCalledWith('Flores');

    setSucursalSeleccionada.mockClear();
    renderHook(
      (props: UseContenedorDatosCajaProps) => useContenedorDatosCaja(props),
      {
        initialProps: crearProps({ sucursalSeleccionada: 'Centro', setSucursalSeleccionada }),
        wrapper: crearWrapper(usuarioCaja),
      },
    );
    expect(setSucursalSeleccionada).not.toHaveBeenCalled();

    setSucursalSeleccionada.mockClear();
    renderHook(
      (props: UseContenedorDatosCajaProps) => useContenedorDatosCaja(props),
      {
        initialProps: crearProps({ sucursalSeleccionada: undefined, setSucursalSeleccionada }),
        wrapper: crearWrapper(usuarioAdmin),
      },
    );
    expect(setSucursalSeleccionada).not.toHaveBeenCalled();
  });
});
