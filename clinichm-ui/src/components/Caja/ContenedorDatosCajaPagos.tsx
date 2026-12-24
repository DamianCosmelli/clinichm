import React from 'react';
import Dropdown from '../common/Dropdown';
import iconoPlus from '../../assets/icon-plus-line-dorado.svg';
import iconoInfo from '../../assets/iconoInfo.svg';
import iconoEliminar from '../../assets/iconoEliminar.svg'; // Importar el ícono de eliminar
import type { PagoCaja } from '../../hooks/useContenedorDatosCaja';

interface ContenedorDatosCajaPagosProps {
  mediosDePago: { id: number; medioPago: string }[];
  medioDePagoSeleccionado: string | undefined;
  setMedioDePagoSeleccionado: React.Dispatch<React.SetStateAction<string | undefined>>;
  pagos: PagoCaja[];
  mostrarTablaPagos: boolean;
  diferenciaTotal: number;
  totalPagos: number;
  totalConDescuento: number;
  vueltoCalculado: string;
  cotizacionDolarFija: number | null;
  horaAcreditacion: string;
  setHoraAcreditacion: React.Dispatch<React.SetStateAction<string>>;
  voucher: number | undefined;
  setVoucher: React.Dispatch<React.SetStateAction<number | undefined>>;
  numeroFactura: string;
  setNumeroFactura: React.Dispatch<React.SetStateAction<string>>;
  notas: string;
  setNotas: React.Dispatch<React.SetStateAction<string>>;
  agregarPago: () => void;
  eliminarPago: (index: number) => void;
  actualizarMonto: (index: number, nuevoMonto: number) => void;
  cambiarCotizacionDolar: (valor: string) => void;
}

const ContenedorDatosCajaPagos: React.FC<ContenedorDatosCajaPagosProps> = ({
  mediosDePago,
  medioDePagoSeleccionado,
  setMedioDePagoSeleccionado,
  pagos,
  mostrarTablaPagos,
  diferenciaTotal,
  totalPagos,
  totalConDescuento,
  vueltoCalculado,
  cotizacionDolarFija,
  horaAcreditacion,
  setHoraAcreditacion,
  voucher,
  setVoucher,
  numeroFactura,
  setNumeroFactura,
  notas,
  setNotas,
  agregarPago,
  eliminarPago,
  actualizarMonto,
  cambiarCotizacionDolar,
}) => {
  return (
    <div className="flex-1 flex flex-col gap-4">
      <div>
        <Dropdown
          options={mediosDePago
            .sort((a, b) => a.id - b.id) //ordena los MPs por id
            .map((medio) => medio.medioPago)}
          placeholder="Seleccione un medio de pago"
          onChange={(value) => setMedioDePagoSeleccionado(value)}
          value={medioDePagoSeleccionado}
        />
      </div>
      <div
        data-estado="Activo"
        data-show-icon="true"
        className="w-full h-full flex justify-start items-center gap-1 ml-75 cursor-pointer"
        onClick={agregarPago}
      >
        <div className="w-6 h-6 relative overflow-hidden">
          <img
            src={iconoPlus} // Cambiar a un ícono adecuado
            alt="Agregar pago"
            className="absolute w-3.5 h-3.5 left-[5px] top-[5px]"
          />
        </div>
        <div className="flex flex-col justify-center text-[#85673B] text-[14px] font-poppins font-semibold leading-[19.6px] break-words">
          Agregar pago
        </div>
      </div>
      {/* Mostrar barra de progreso si hay diferencia en el total */}
      {diferenciaTotal !== 0 && (
        <div className="mt-4 w-105">
          <div className="w-full bg-gray-300 rounded-full h-4 ml-4">
            <div
              className={`h-4 rounded-full ${
                diferenciaTotal > 0 ? 'bg-yellow-500' : 'bg-red-500'
              }`}
              style={{
                width: `${Math.min(
                  (totalPagos / totalConDescuento) * 100,
                  100
                )}%`,
              }}
            ></div>
          </div>
          <div className="text-sm text-gray-700 mt-2 ml-4 text-center">
            {diferenciaTotal > 0
              ? `Faltan $${diferenciaTotal.toFixed(2)} del total de $${totalConDescuento.toFixed(2)}.`
              : `El monto excede el total de $${totalConDescuento.toFixed(2)} por $${Math.abs(diferenciaTotal).toFixed(2)}.`}
          </div>
        </div>
      )}
      {mostrarTablaPagos && pagos.length > 0 && (
        <>
          <table className="w-105 mt-2 ml-4 border-collapse border border-gray-300 text-sm">
            <thead>
              <tr>
                <th className="border border-gray-300 px-1 py-1 w-26">Medio</th>
                <th className="border border-gray-300 px-1 py-1 w-2">Monto</th>
              </tr>
            </thead>
            <tbody>
              {pagos.map((pago, index) => {
                const medio = mediosDePago.find((m) => m.medioPago === pago.medio);
                const isSinCargo = pago.id === 6;

                return (
                  <tr key={index}>
                    <td className="border border-gray-300 px-1 py-1 text-center">
                      <span className="w-full text-sm p-1 border-none text-center">{medio?.medioPago}</span>
                    </td>
                    <td className="border border-gray-300 px-1 py-1">
                      <input
                        type="number"
                        step={0.1}
                        min={0}
                        className="w-full text-sm p-1 border border-gray-300 rounded text-center"
                        value={isSinCargo ? totalConDescuento : pago.monto}
                        onChange={(e) => !isSinCargo && actualizarMonto(index, Number(e.target.value))}
                        onFocus={(e) => e.target.select()}
                        readOnly={isSinCargo}
                      />
                    </td>
                    <td className="border border-gray-300 px-1 py-1 w-4">
                      <img
                        src={iconoEliminar}
                        alt="Eliminar"
                        className="cursor-pointer w-4 h-4"
                        onClick={() => eliminarPago(index)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td className="border border-gray-300 px-1 py-1 font-semibold pl-4">Total</td>
                <td className="border border-gray-300 px-1 py-1 font-semibold text-center">
                  {totalPagos.toFixed(2)}
                </td>
                <td className="border border-gray-300 px-1 py-1"></td>
              </tr>
            </tfoot>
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
              Total expresado en pesos
            </div>
          </div>
          {/* Mostrar siempre la cotización del dólar si "Efectivo Dolar" está presente en la tabla */}
          {pagos.some((pago) => pago.medio === 'Efectivo Dolar') && (
            <div className="mt-2">
              <label className="label-general">Cotización Dolar</label>
              <input
                type="text"
                className="input-style"
                value={`$${cotizacionDolarFija !== null ? cotizacionDolarFija.toFixed(2) : ''}`}
                onChange={(e) => cambiarCotizacionDolar(e.target.value)}
              />
            </div>
          )}
        </>
      )}
      {/* Mostrar hora de acreditación si "Transferencia" está presente */}
      {pagos.some((pago) => pago.medio === 'Transferencia') && (
        <div className="mt-2">
          <label className="label-general">Hora de acreditación</label>
          <input
            type="time"
            className="input-style"
            value={horaAcreditacion}
            onChange={(e) => setHoraAcreditacion(e.target.value)}
          />
        </div>
      )}
      <div>
        <label className="label-general">Voucher o promoción</label>
        <input
          type="number"
          step="0.01"
          min={0}
          className="input-style"
          placeholder="Ingrese el voucher o promoción"
          value={voucher !== undefined ? voucher : ""}
          onChange={(e) => setVoucher(e.target.value === "" ? undefined : Number(e.target.value))}
          onFocus={(e) => e.target.select()}
        />
        <div className="w-full h-full flex justify-start items-center gap-2 ml-4">
          <div className="w-3.5 h-3.5 flex justify-start items-center ">
            <img
              src={iconoInfo}
              alt="Información"
              className="w-3 h-3"
            />
          </div>
          <div className="text-[#5E5D5D] text-[14px] font-poppins font-normal leading-[19.6px] break-words">
            Valor en pesos
          </div>
        </div>
      </div>
      <div>
        <label className="label-general font-bold!">Total</label>
        <input
          type="text"
          className="input-style font-semibold!"
          value={`$${totalConDescuento.toFixed(2)}`}
          readOnly
        />
      </div>
      <div>
        <label className="label-general">Vuelto</label>
        <input
          type="text"
          className="input-style"
          value={`$${vueltoCalculado}`}
          readOnly
        />
      </div>
      <div>
        <label className="label-general">Número de factura</label>
        <input
          type="text"
          className="input-style"
          placeholder="Ingrese el número de comprobante"
          value={numeroFactura}
          onChange={(e) => setNumeroFactura(e.target.value)}
        />
        <div className="w-full h-full flex justify-start items-center gap-2 ml-4">
          <div className="w-3.5 h-3.5 flex justify-start items-center ">
            <img
              src={iconoInfo}
              alt="Información"
              className="w-3 h-3"
            />
          </div>
          <div className="text-[#5E5D5D] text-[14px] font-poppins font-normal leading-[19.6px] break-words">
            Solo al emitir factura
          </div>
        </div>
      </div>
      {/**** NOTAS ******/}
      <div>
        <label className="label-general">Notas</label>
        <textarea
          className="input-style"
          placeholder="Ingrese notas del pago"
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
        />
      </div>
    </div>
  );
};

export default ContenedorDatosCajaPagos;
