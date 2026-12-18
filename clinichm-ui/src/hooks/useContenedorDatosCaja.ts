import { useContext, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { AuthContext } from '../utils/authContext';
import { ROLES } from '../utils/roles';

export interface PagoCaja {
  id: number;
  medio: string;
  monto: number;
}

export interface TratamientoSeleccionado {
  tratamientoId: number;
  nombre: string;
  conComision: boolean;
}

export interface ProductoSeleccionado {
  productoId: number;
  nombre: string;
  cantidad: number;
}

export interface UseContenedorDatosCajaProps {
  mediosDePago: { id: number; medioPago: string }[];
  tratamientos: { id: number; nombreTratamiento: string; precioEfectivo: number; precioOtrosMediosDePago: number }[];
  productos: { id: number; nombre: string }[];
  medioDePagoSeleccionado: string | undefined;
  tratamientoSeleccionado: string | undefined;
  productoSeleccionado: string | undefined;
  cantidad: number;
  voucher: number | undefined;
  cotizacionDolar: number | null;
  setCotizacionDolar: Dispatch<SetStateAction<number | null>>;
  sucursalSeleccionada: string | undefined;
  setSucursalSeleccionada: Dispatch<SetStateAction<string | undefined>>;
  setTotal: Dispatch<SetStateAction<number | undefined>>;
  setVuelto: Dispatch<SetStateAction<number | undefined>>;
  setMedioDePagoListado: Dispatch<SetStateAction<PagoCaja[]>>;
  setTratamientosListado: Dispatch<SetStateAction<TratamientoSeleccionado[]>>;
  setProductosListado: Dispatch<SetStateAction<ProductoSeleccionado[]>>;
}

const useContenedorDatosCaja = ({
  mediosDePago,
  tratamientos,
  productos,
  medioDePagoSeleccionado,
  tratamientoSeleccionado,
  productoSeleccionado,
  cantidad,
  voucher,
  cotizacionDolar,
  setCotizacionDolar,
  sucursalSeleccionada,
  setSucursalSeleccionada,
  setTotal,
  setVuelto,
  setMedioDePagoListado,
  setTratamientosListado,
  setProductosListado,
}: UseContenedorDatosCajaProps) => {
  const [pagos, setPagos] = useState<PagoCaja[]>([]);
  const [tratamientosSeleccionados, setTratamientosSeleccionados] = useState<TratamientoSeleccionado[]>([]);
  const [productosSeleccionados, setProductosSeleccionados] = useState<ProductoSeleccionado[]>([]);
  const [mostrarTablaTratamientos, setMostrarTablaTratamientos] = useState(false);
  const [mostrarTablaProductos, setMostrarTablaProductos] = useState(false);
  const [mostrarTablaPagos, setMostrarTablaPagos] = useState(false);
  const [cotizacionDolarFija, setCotizacionDolarFija] = useState<number | null>(null);
  const { user } = useContext(AuthContext);
  const esAdmin = user?.role === ROLES.ADMIN;

  // Verificar si hay algún medio de pago de Tarjeta De Credito o Tarjeta De Debito
  const usaOtrosMediosDePago = pagos.some(
    (pago) => pago.medio === 'Tarjeta De Credito' || pago.medio === 'Tarjeta De Debito',
  );

  const calcularTotalTratamientos = () => {
    if (tratamientosSeleccionados.length === 0) {
      return 0;
    }

    return tratamientosSeleccionados.reduce((acc, tratamiento) => {
      const tratamientoEncontrado = tratamientos.find((t) => t.nombreTratamiento === tratamiento.nombre);
      if (tratamientoEncontrado) {
        const precio = usaOtrosMediosDePago
          ? tratamientoEncontrado.precioOtrosMediosDePago
          : tratamientoEncontrado.precioEfectivo;
        return acc + precio;
      }
      return acc;
    }, 0);
  };

  const calcularTotalConDescuento = () => {
    const totalTratamientos = calcularTotalTratamientos();
    return totalTratamientos - (voucher || 0); // Descontar el voucher
  };

  const calcularTotalPagos = () => {
    return pagos.reduce((acc, pago) => {
      const montoConvertido =
        pago.medio === 'Efectivo Dolar' && cotizacionDolarFija !== null
          ? pago.monto * cotizacionDolarFija
          : pago.monto;
      return acc + montoConvertido;
    }, 0);
  };

  const calcularDiferenciaTotal = () => {
    const sumaPagos = calcularTotalPagos();
    const totalTratamientos = calcularTotalTratamientos();
    const totalConDescuento = totalTratamientos - (voucher || 0); // Descontar el voucher
    return totalConDescuento - sumaPagos;
  };

  const calcularVuelto = () => {
    const diferencia = calcularDiferenciaTotal();
    return diferencia < 0 ? Math.abs(diferencia).toFixed(2) : '0.00';
  };

  const totalConDescuento = calcularTotalConDescuento();
  const totalPagos = calcularTotalPagos();
  const diferenciaTotal = calcularDiferenciaTotal();
  const vueltoCalculado = calcularVuelto();

  const obtenerPrecioTratamiento = (nombre: string) => {
    const tratamientoEncontrado = tratamientos.find((t) => t.nombreTratamiento === nombre);
    if (!tratamientoEncontrado) {
      return 0;
    }
    return usaOtrosMediosDePago
      ? tratamientoEncontrado.precioOtrosMediosDePago
      : tratamientoEncontrado.precioEfectivo;
  };

  const eliminarPago = (index: number) => {
    const nuevosPagos = pagos.filter((_, i) => i !== index);
    setPagos(nuevosPagos);
  };

  const agregarPago = () => {
    const medioSeleccionado = mediosDePago.find((medio) => medio.medioPago === medioDePagoSeleccionado);
    if (!medioSeleccionado) return;

    const sinCargoAgregado = pagos.some((pago) => pago.id === 6);
    const esSinCargo = medioSeleccionado.id === 6;

    // Reglas:
    // 1. No permitir agregar "Sin Cargo" si hay otro medio
    // 2. No permitir agregar otro medio si ya está "Sin Cargo"
    if (esSinCargo && pagos.length > 0) return;
    if (!esSinCargo && sinCargoAgregado) return;

    // Permitir múltiples tarjetas (débito/crédito), pero no otros medios duplicados
    const esTarjeta = medioSeleccionado.medioPago.includes('Tarjeta'); // Ajusta según tus medios de pago
    const yaAgregadoNoTarjeta = !esTarjeta && pagos.some((pago) => pago.medio === medioSeleccionado.medioPago);

    if (yaAgregadoNoTarjeta) return; // Evita duplicados en medios NO tarjeta

    // Establecer el monto inicial: si es "Sin Cargo", usar el total, sino 0
    const montoInicial = esSinCargo ? calcularTotalConDescuento() : 0;

    setPagos([...pagos, { id: medioSeleccionado.id, medio: medioSeleccionado.medioPago, monto: montoInicial }]);
    setMostrarTablaPagos(true);

    // Fijar la cotización del dólar si se agrega "Efectivo Dolar"
    if (medioSeleccionado.medioPago === 'Efectivo Dolar' && cotizacionDolar !== null) {
      setCotizacionDolarFija((prev) => prev ?? cotizacionDolar); // Solo fijar si no está ya fijada
    }
  };

  const agregarTratamiento = () => {
    if (tratamientoSeleccionado) {
      const tratamientoObj = tratamientos.find((t) => t.nombreTratamiento === tratamientoSeleccionado);
      if (tratamientoObj) {
        setTratamientosSeleccionados([
          ...tratamientosSeleccionados,
          { tratamientoId: tratamientoObj.id, nombre: tratamientoSeleccionado, conComision: true },
        ]); // Por defecto true
      }
      setMostrarTablaTratamientos(true);
    }
  };

  const eliminarTratamiento = (index: number) => {
    setTratamientosSeleccionados(tratamientosSeleccionados.filter((_, i) => i !== index));
  };

  const agregarProducto = () => {
    if (productoSeleccionado && !productosSeleccionados.some((p) => p.nombre === productoSeleccionado)) {
      const productoObj = productos.find((p) => p.nombre === productoSeleccionado);
      if (productoObj) {
        setProductosSeleccionados([
          ...productosSeleccionados,
          { productoId: productoObj.id, nombre: productoSeleccionado, cantidad },
        ]);
      }
      setMostrarTablaProductos(true);
    }
  };

  const eliminarProducto = (index: number) => {
    setProductosSeleccionados(productosSeleccionados.filter((_, i) => i !== index));
  };

  const actualizarMonto = (index: number, nuevoMonto: number) => {
    const nuevosPagos = [...pagos];
    nuevosPagos[index].monto = nuevoMonto;
    setPagos(nuevosPagos);
  };

  const actualizarCantidadProducto = (index: number, nuevaCantidad: number) => {
    const nuevosProductos = [...productosSeleccionados];
    nuevosProductos[index].cantidad = nuevaCantidad;
    setProductosSeleccionados(nuevosProductos);
  };

  const actualizarConComision = (index: number, conComision: boolean) => {
    const nuevosTratamientos = [...tratamientosSeleccionados];
    nuevosTratamientos[index].conComision = conComision;
    setTratamientosSeleccionados(nuevosTratamientos);
  };

  const cambiarCotizacionDolar = (valor: string) => {
    const sinSimbolo = valor.replace(/[^0-9.,]/g, '').replace(',', '.');
    const numero = parseFloat(sinSimbolo);
    if (!isNaN(numero)) {
      setCotizacionDolarFija(numero);
      setCotizacionDolar(numero);
    }
  };

  useEffect(() => {
    setTotal(totalConDescuento);
    setVuelto(Number(vueltoCalculado));
  });

  useEffect(() => {
    setMedioDePagoListado(pagos);
    setTratamientosListado(tratamientosSeleccionados);
    setProductosListado(productosSeleccionados);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagos, tratamientosSeleccionados, productosSeleccionados]);

  useEffect(() => {
    // Actualizar montos de "Sin Cargo" cuando cambie el total
    // Solo actualizar si hay pagos y no estamos en proceso de eliminación
    if (pagos.length > 0) {
      const tieneSinCargo = pagos.some((pago) => pago.id === 6);
      if (tieneSinCargo) {
        const nuevosPagos = pagos.map((pago) => {
          if (pago.id === 6) {
            return { ...pago, monto: totalConDescuento };
          }
          return pago;
        });
        // Solo actualizar si realmente hubo un cambio
        if (JSON.stringify(nuevosPagos) !== JSON.stringify(pagos)) {
          setPagos(nuevosPagos);
        }
      }
    }
  }, [totalConDescuento, pagos]);

  useEffect(() => {
    if (user?.role !== ROLES.ADMIN && !sucursalSeleccionada) {
      setSucursalSeleccionada(user?.sucursal);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  return {
    esAdmin,
    pagos,
    tratamientosSeleccionados,
    productosSeleccionados,
    mostrarTablaTratamientos,
    mostrarTablaProductos,
    mostrarTablaPagos,
    cotizacionDolarFija,
    usaOtrosMediosDePago,
    totalConDescuento,
    totalPagos,
    diferenciaTotal,
    vueltoCalculado,
    agregarPago,
    eliminarPago,
    actualizarMonto,
    agregarTratamiento,
    eliminarTratamiento,
    actualizarConComision,
    agregarProducto,
    eliminarProducto,
    actualizarCantidadProducto,
    obtenerPrecioTratamiento,
    cambiarCotizacionDolar,
  };
};

export default useContenedorDatosCaja;
