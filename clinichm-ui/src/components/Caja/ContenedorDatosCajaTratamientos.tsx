import React from 'react';
import Dropdown from '../common/Dropdown';
import iconoPlus from '../../assets/icon-plus-line-dorado.svg';
import iconoInfo from '../../assets/iconoInfo.svg';
import iconoEliminar from '../../assets/iconoEliminar.svg'; // Importar el ícono de eliminar
import type { ProductoSeleccionado, TratamientoSeleccionado } from '../../hooks/useContenedorDatosCaja';

interface ContenedorDatosCajaTratamientosProps {
  sucursales: { id: number; nombre: string }[];
  medicos: { id: number; nombre: string }[];
  tratamientos: { id: number; nombreTratamiento: string; precioEfectivo: number; precioOtrosMediosDePago: number }[];
  productos: { id: number; nombre: string }[];
  esAdmin: boolean;
  sucursalSeleccionada: string | undefined;
  setSucursalSeleccionada: React.Dispatch<React.SetStateAction<string | undefined>>;
  medicoSeleccionado: string | undefined;
  setMedicoSeleccionado: React.Dispatch<React.SetStateAction<string | undefined>>;
  tratamientoSeleccionado: string | undefined;
  handleTratamientoChange: (nombreTratamiento: string) => void;
  productoSeleccionado: string | undefined;
  handlerProductoChange: (nombre: string) => void;
  mostrarTablaTratamientos: boolean;
  tratamientosSeleccionados: TratamientoSeleccionado[];
  obtenerPrecioTratamiento: (nombre: string) => number;
  agregarTratamiento: () => void;
  eliminarTratamiento: (index: number) => void;
  actualizarConComision: (index: number, conComision: boolean) => void;
  mostrarTablaProductos: boolean;
  productosSeleccionados: ProductoSeleccionado[];
  agregarProducto: () => void;
  eliminarProducto: (index: number) => void;
  actualizarCantidadProducto: (index: number, nuevaCantidad: number) => void;
}

const ContenedorDatosCajaTratamientos: React.FC<ContenedorDatosCajaTratamientosProps> = ({
  sucursales,
  medicos,
  tratamientos,
  productos,
  esAdmin,
  sucursalSeleccionada,
  setSucursalSeleccionada,
  medicoSeleccionado,
  setMedicoSeleccionado,
  tratamientoSeleccionado,
  handleTratamientoChange,
  productoSeleccionado,
  handlerProductoChange,
  mostrarTablaTratamientos,
  tratamientosSeleccionados,
  obtenerPrecioTratamiento,
  agregarTratamiento,
  eliminarTratamiento,
  actualizarConComision,
  mostrarTablaProductos,
  productosSeleccionados,
  agregarProducto,
  eliminarProducto,
  actualizarCantidadProducto,
}) => {
  return (
    <div className="flex-1 flex flex-col gap-4">
      <div>
        <Dropdown
          options={sucursales.map((sucursal) => sucursal.nombre)}
          placeholder="Seleccione una sede"
          onChange={(value) => {
            setSucursalSeleccionada(value);
          }}
          value={sucursalSeleccionada}
          disabled={esAdmin ? false : true}
        />
      </div>
      <div>
        <Dropdown
          options={medicos.map((medico) => medico.nombre)}
          placeholder="Seleccione un médico"
          onChange={(value) => {
            setMedicoSeleccionado(value);
          }}
          value={medicoSeleccionado}
        />
      </div>
      <div className="flex items-center gap-2">
        <Dropdown
          options={tratamientos
            .slice() // Creamos una copia para no modificar el array original
            .sort((a, b) => a.nombreTratamiento.localeCompare(b.nombreTratamiento)) // Ordenamos alfabéticamente
            .map((tratamiento) => tratamiento.nombreTratamiento)}
          placeholder="Seleccione un tratamiento"
          onChange={handleTratamientoChange}
          value={tratamientoSeleccionado}
        />
      </div>
      <div
        data-estado="Activo"
        data-show-icon="true"
        className="w-full h-full flex justify-start items-center gap-1 ml-65 cursor-pointer"
        onClick={agregarTratamiento}
      >
        <div className="w-6 h-6 relative overflow-hidden">
          <img
            src={iconoPlus} // Cambiar a un ícono adecuado
            alt="Agregar tratamiento"
            className="absolute w-3.5 h-3.5 left-[5px] top-[5px]"
          />
        </div>
        <div className="flex flex-col justify-center text-[#85673B] text-[14px] font-poppins font-semibold leading-[19.6px] break-words">
          Agregar tratamiento
        </div>
      </div>
      {mostrarTablaTratamientos && tratamientosSeleccionados.length > 0 && (
        <table className="w-105 mt-2 ml-4 border-collapse border border-gray-300 text-sm">
          <thead>
            <tr>
              <th className="border border-gray-300 px-4 py-1 w-8">Tratamiento</th>
              <th className="border border-gray-300 px-2 py-1 w-4">Con Comisión</th>
              <th className="border border-gray-300 px-2 py-1 w-4">Precio</th>
            </tr>
          </thead>
          <tbody>
            {tratamientosSeleccionados.map((tratamiento, index) => {
              const precio = obtenerPrecioTratamiento(tratamiento.nombre);

              return (
                <tr key={index}>
                  <td className="border border-gray-300 px-2 py-1 text-center">{tratamiento.nombre}</td>
                  <td className="border border-gray-300 px-2 py-1 text-center">
                    <input
                      type="checkbox"
                      checked={tratamiento.conComision}
                      onChange={(e) => actualizarConComision(index, e.target.checked)}
                    />
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-center">{`$${precio.toFixed(2)}`}</td>
                  <td className="border border-gray-300 px-1 py-1 w-6">
                    <img
                      src={iconoEliminar}
                      alt="Eliminar"
                      className="cursor-pointer w-4 h-4"
                      onClick={() => eliminarTratamiento(index)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="mt-4">
        <Dropdown
          options={productos
            .slice() // Creamos una copia para no modificar el array original
            .sort((a, b) => a.nombre.localeCompare(b.nombre)) // Ordenamos alfabéticamente
            .map((producto) => producto.nombre)}
          placeholder="Seleccione un producto"
          onChange={handlerProductoChange}
          value={productoSeleccionado}
        />
      </div>
      <div
        data-estado="Activo"
        data-show-icon="true"
        className="w-full h-full flex justify-start items-center gap-1 ml-69 cursor-pointer"
        onClick={agregarProducto}
      >
        <div className="w-6 h-6 relative overflow-hidden">
          <img
            src={iconoPlus} // Cambiar a un ícono adecuado
            alt="Agregar producto"
            className="absolute w-3.5 h-3.5 left-[5px] top-[5px]"
          />
        </div>
        <div className="flex flex-col justify-center text-[#85673B] text-[14px] font-poppins font-semibold leading-[19.6px] break-words">
          Agregar producto
        </div>
      </div>
      {mostrarTablaProductos && productosSeleccionados.length > 0 && (
        <>
          <table className="w-105 mt-2 ml-4 border-collapse border border-gray-300 text-sm">
            <thead>
              <tr>
                <th className="border border-gray-300 px-3 py-1">Producto</th>
                <th className="border border-gray-300 px-2 py-1">Cantidad</th>
              </tr>
            </thead>
            <tbody>
              {productosSeleccionados.map((producto, index) => (
                <tr key={index}>
                  <td className="border border-gray-300 px-6 py-1 text-center">{producto.nombre}</td>
                  <td className="border border-gray-300 px-2 py-1 w-10">
                    <input
                      type="number"
                      step={0.25}
                      min={0}
                      className="w-full text-sm p-1 border border-gray-300 rounded text-center"
                      value={producto.cantidad}
                      onChange={(e) => actualizarCantidadProducto(index, Number(e.target.value))}
                      onFocus={(e) => e.target.select()}
                    />
                  </td>
                  <td className="border border-gray-300 px-1 py-1 w-6">
                    <img
                      src={iconoEliminar}
                      alt="Eliminar"
                      className="cursor-pointer w-4 h-4"
                      onClick={() => eliminarProducto(index)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="w-full h-full flex justify-start items-center gap-2 ml-4">
            <div className="w-3.5 h-3.5 flex justify-start items-center ">
              <img
                src={iconoInfo}
                alt="Información"
                className="w-3 h-3"
              />
            </div>
            <div className="text-[#5E5D5D] text-[14px] font-poppins font-normal leading-[19.6px] break-words">
              Toxinas: Ingrese la cantidad de unidades suministrada.
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ContenedorDatosCajaTratamientos;
