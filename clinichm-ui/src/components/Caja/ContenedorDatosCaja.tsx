import React from 'react';
import ContenedorDatosCajaTratamientos from './ContenedorDatosCajaTratamientos';
import ContenedorDatosCajaPagos from './ContenedorDatosCajaPagos';
import useContenedorDatosCaja from '../../hooks/useContenedorDatosCaja';

interface ContenedorDatosCajaProps {
  sucursales: { id: number; nombre: string }[]; // Agregar 'id'
  mediosDePago: { id: number; medioPago: string }[];
  medicos: { id: number; nombre: string }[]; // Agregar 'id'
  tratamientos: { id: number; nombreTratamiento: string; precioEfectivo: number; precioOtrosMediosDePago: number }[];
  productos: { id: number; nombre: string }[];
  idPaciente: number | null; // Agregar 'idPaciente'
  medioDePagoSeleccionado: string | undefined;
  setMedioDePagoSeleccionado: React.Dispatch<React.SetStateAction<string | undefined>>;
  sucursalSeleccionada: string | undefined;
  setSucursalSeleccionada: React.Dispatch<React.SetStateAction<string | undefined>>;
  medicoSeleccionado: string | undefined;
  setMedicoSeleccionado: React.Dispatch<React.SetStateAction<string | undefined>>;
  tratamientoSeleccionado: string | undefined;
  handleTratamientoChange: (nombreTratamiento: string) => void;
  productoSeleccionado: string | undefined;
  handlerProductoChange: (nombre: string) => void;
  cantidad: number;
  //setCantidad: React.Dispatch<React.SetStateAction<number>>;
  cotizacionDolar: number | null;
  setCotizacionDolar: React.Dispatch<React.SetStateAction<number | null>>;
  horaAcreditacion: string;
  setHoraAcreditacion: React.Dispatch<React.SetStateAction<string>>;
  total: number | undefined;
  setTotal:React.Dispatch<React.SetStateAction<number | undefined>>;
  vuelto: number | undefined;
  setVuelto:React.Dispatch<React.SetStateAction<number | undefined>>;
  numeroFactura: string;
  setNumeroFactura: React.Dispatch<React.SetStateAction<string>>;
  voucher: number | undefined;
  setVoucher: React.Dispatch<React.SetStateAction<number | undefined>>;
  
  setMedioDePagoListado: React.Dispatch<React.SetStateAction<{ id: number; medio: string; monto: number }[]>>;
  setTratamientosListado: React.Dispatch<React.SetStateAction<{ tratamientoId: number; nombre: string; conComision: boolean }[]>>;
  setProductosListado: React.Dispatch<React.SetStateAction<{ productoId: number; nombre: string; cantidad: number }[]>>;

  notas: string;
  setNotas: React.Dispatch<React.SetStateAction<string>>;
}

const ContenedorDatosCaja: React.FC<ContenedorDatosCajaProps> = ({
  sucursales,
  mediosDePago,
  medicos,
  tratamientos,
  productos,
  medioDePagoSeleccionado,
  setMedioDePagoSeleccionado,
  sucursalSeleccionada,
  setSucursalSeleccionada,
  medicoSeleccionado,
  setMedicoSeleccionado,
  tratamientoSeleccionado,
  handleTratamientoChange,
  productoSeleccionado,
  handlerProductoChange,
  cantidad,

  cotizacionDolar,
  setCotizacionDolar,
  setTotal,
  setVuelto,
  horaAcreditacion,
  setHoraAcreditacion,
  
  numeroFactura,
  setNumeroFactura,
  voucher,
  setVoucher,
  //idPaciente, // Agregar idPaciente aquí

  setMedioDePagoListado,
  setTratamientosListado,
  setProductosListado,
  notas,
  setNotas,

}) => {
  const {
    esAdmin,
    pagos,
    tratamientosSeleccionados,
    productosSeleccionados,
    mostrarTablaTratamientos,
    mostrarTablaProductos,
    mostrarTablaPagos,
    cotizacionDolarFija,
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
  } = useContenedorDatosCaja({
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
  });

  return (
    <div className="flex-1 px-4 py-6 bg-[#FBFBFB] rounded-md outline-2 outline-[#D4D4D4] flex flex-col justify-start items-start gap-6">
      <div className="w-full text-[#111111] text-lg font-poppins font-semibold leading-7 break-words">
        Datos para caja
      </div>
      <div className="w-full flex justify-start items-start gap-">
        {/* Columna 1 */}
        <ContenedorDatosCajaTratamientos
          sucursales={sucursales}
          medicos={medicos}
          tratamientos={tratamientos}
          productos={productos}
          esAdmin={esAdmin}
          sucursalSeleccionada={sucursalSeleccionada}
          setSucursalSeleccionada={setSucursalSeleccionada}
          medicoSeleccionado={medicoSeleccionado}
          setMedicoSeleccionado={setMedicoSeleccionado}
          tratamientoSeleccionado={tratamientoSeleccionado}
          handleTratamientoChange={handleTratamientoChange}
          productoSeleccionado={productoSeleccionado}
          handlerProductoChange={handlerProductoChange}
          mostrarTablaTratamientos={mostrarTablaTratamientos}
          tratamientosSeleccionados={tratamientosSeleccionados}
          obtenerPrecioTratamiento={obtenerPrecioTratamiento}
          agregarTratamiento={agregarTratamiento}
          eliminarTratamiento={eliminarTratamiento}
          actualizarConComision={actualizarConComision}
          mostrarTablaProductos={mostrarTablaProductos}
          productosSeleccionados={productosSeleccionados}
          agregarProducto={agregarProducto}
          eliminarProducto={eliminarProducto}
          actualizarCantidadProducto={actualizarCantidadProducto}
        />
        {/* Columna 2 */}
        <ContenedorDatosCajaPagos
          mediosDePago={mediosDePago}
          medioDePagoSeleccionado={medioDePagoSeleccionado}
          setMedioDePagoSeleccionado={setMedioDePagoSeleccionado}
          pagos={pagos}
          mostrarTablaPagos={mostrarTablaPagos}
          diferenciaTotal={diferenciaTotal}
          totalPagos={totalPagos}
          totalConDescuento={totalConDescuento}
          vueltoCalculado={vueltoCalculado}
          cotizacionDolarFija={cotizacionDolarFija}
          horaAcreditacion={horaAcreditacion}
          setHoraAcreditacion={setHoraAcreditacion}
          voucher={voucher}
          setVoucher={setVoucher}
          numeroFactura={numeroFactura}
          setNumeroFactura={setNumeroFactura}
          notas={notas}
          setNotas={setNotas}
          agregarPago={agregarPago}
          eliminarPago={eliminarPago}
          actualizarMonto={actualizarMonto}
          cambiarCotizacionDolar={cambiarCotizacionDolar}
        />
      </div>
    </div>
  );
};

export default ContenedorDatosCaja;
