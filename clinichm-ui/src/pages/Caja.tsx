import React, { useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Line } from 'react-chartjs-2';
import { Chart, CategoryScale, LinearScale, PointElement, LineElement, Tooltip as ChartTooltip } from 'chart.js';

Chart.register(CategoryScale, LinearScale, PointElement, LineElement, ChartTooltip);
import BotonConIcono from "../components/common/BotonConIcono";
import TableListados from "../components/common/TableListados";
import iconoRetiro from '../assets/icon-retiro.svg';
import iconoCobro from '../assets/icono-cobro.svg';
import iconoCierreCaja from '../assets/icono-cierreCaja.svg';
import iconoDescargar from '../assets/icono-descarga.svg'; // Importar el ícono de descarga
import infoIcon from '../assets/iconoInfo.svg'; // Importar el ícono de información
import {Tooltip} from "../components/common/ui";// Tooltip local, sin Material Tailwind
import '../styles/caja.css';
import Loading from './common/Loading'; // Importar el componente Loading
import { AuthContext } from '../utils/authContext'; // Importar el contexto de autenticación
import { ROLES } from '../utils/roles';
import PopupReporteCentral from '../components/CierreCaja/PopupReporteCentral';
import IconoNotas from '../assets/IconoComentario.svg';
import PopupNotas from '../components/common/PopupNotas';
import useCajaPanel from '../hooks/useCajaPanel';


const Caja: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useContext(AuthContext);
  const {
    mostrarPopup,
    setMostrarPopup,
    fecha,
    setFecha,
    filtro,
    setFiltro,
    page,
    totalPages,
    handlePageChange,
    mediosDePago,
    sucursales,
    error,
    isLoading,
    notasSeleccionadas,
    verNotas,
    setVerNotas,
    movimientosFiltradosTabla,
    cierresFiltradosTabla,
    ingresosTotales,
    movimientosChartData,
    mediosPagoResumen,
    handleGenerarReporte,
    handleMovimientosYcom,
  } = useCajaPanel({ user, navigate });

  if (error) {
    return <div className="error-message">{error}</div>;
  }

  const TABLE_HEAD_CIERRES = ["Cierre de caja", "Operación", "Sede", "Monto"];
  const TABLE_HEAD = ["Movimiento", "Operación", "Sede", "Monto"," "];

  const filasMovimientos = movimientosFiltradosTabla.map((row) => ({
    Movimiento: (
      <div className="flex items-center gap-2">
        {row.movimiento.iconSrc && <img src={row.movimiento.iconSrc} alt={row.movimiento.medioPagoNombre} className="w-6 h-6" />}
        <span className="font-bold">{row.movimiento.medioPagoNombre}</span>
      </div>
    ),
    Operación: row.operacion,
    Sede: row.sede,
    Monto: (
      <div className={row.monto.className}>
        {row.monto.text}
        <div className="text-[12px] text-[#000000] font-normal">{row.monto.textoDias}</div>
      </div>
    ),
    ' ': row.notas ? (
      <img
        src={IconoNotas}
        alt="Notas"
        title="Ver Notas"// Tooltip
        className="cursor-pointer w-5 h-5"
        onClick={row.notas.onClick}
      />
    ) : '',
  }));

  const filasCierres = cierresFiltradosTabla.map((row) => ({
    "Cierre de caja": (
      <div
        className="flex items-center gap-2 justify-center cursor-pointer"
        onClick={row.cierre.onClick}
      >
        <img src={iconoCierreCaja} alt="Cierre de caja" className="w-6 h-6" />
        <span className="font-bold">{row.cierre.fechaSinHora}</span>
      </div>
    ),
    Operación: row.operacion,
    Sede: row.sede,
    Monto: (
      <div className={row.monto.className}>
        {row.monto.text}
        <div className="text-[12px] text-[#000000] font-normal">{row.monto.textoDias}</div>
      </div>
    ),
  }));

  const MovimientosChart = () => {
    return (
      <div className="chart-wrapper">
        <Line
          data={movimientosChartData}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              title: { display: true, text: 'Movimientos por Fecha', align: 'start' },
            },
            scales: {
              x: { grid: { display: false } },
              y: { beginAtZero: true },
            },
          }}
        />
      </div>
    );
  };

  return (
    <div className="w-full h-[calc(110vh-180px)] bg-fondo-contenedor relative overflow-hidden">
      <div className="w-full">
        <span className="text-subtitulo mb-4">Caja</span>
        {/** BOTONES **/}
        <div className="boton-retiro-container">
          <BotonConIcono
            label="Retiro"
            onClick={() => navigate('/Retiro')}
            iconSrc={iconoRetiro}
            className="boton-retiro"
          />
        </div>
        <div className="boton-cobro-container">
          <BotonConIcono
            label="Cobro"
            onClick={() => navigate('/cobro')}
            iconSrc={iconoCobro}
            className="boton-cobro"
          />
        </div>
        </div>
        { !isLoading ? (
        <div className="w-full h-full">
        <div className="w-full">
        <div className="dropdown-container">
          <div className="dropdown-caja">
            <select
              className="dropdown-select"
              value={filtro.mes}
              onChange={(e) => setFiltro({ ...filtro, mes: e.target.value })}
            >
              <option value="este-mes">Este mes</option>
              <option value="1">Enero</option>
              <option value="2">Febrero</option>
              <option value="3">Marzo</option>
              
              <option value="4">Abril</option>
              <option value="5">Mayo</option>
              <option value="6">Junio</option>
              <option value="7">Julio</option>
              <option value="8">Agosto</option>
              <option value="9">Septiembre</option>
              <option value="10">Octubre</option>
              <option value="11">Noviembre</option>
              <option value="12">Diciembre</option>
            </select>
          </div>
          <div className="dropdown-caja">
            <select
              className="dropdown-select"
              value={filtro.tipoMovimiento}
              onChange={(e) => setFiltro({ ...filtro, tipoMovimiento: e.target.value })}
            >
              <option value="todos-los-movimientos">Todos los movimientos</option>
              <option value="cobro">Cobro</option>
              <option value="vuelto">Vuelto</option>
              <option value="retiro">Retiro</option>
            </select>
          </div>
          <div className="dropdown-caja">
            <select
              className="dropdown-select"
              value={filtro.medioPago}
              onChange={(e) => setFiltro({ ...filtro, medioPago: e.target.value })}
            >
              <option value="todos">Todos los medios de pago</option>
              {mediosDePago
              .sort((a, b) => a.id - b.id) //ordena los MPs por id
              .map((medio) => (
                <option key={medio.id} value={medio.id}>{medio.medioPago}</option>
              ))}
            </select>
          </div>
          <div className="dropdown-caja">
            <select
              className={`${user?.role !== ROLES.ADMIN ? 'dropdown-select-disabled' : 'dropdown-select'}`}
              value={filtro.sucursal}
              onChange={(e) => setFiltro({ ...filtro, sucursal: e.target.value })}
              disabled={user?.role != ROLES.ADMIN ? true : false}
            >
              <option value="todos">Todas las sucursales</option>
              {sucursales.map((sucursal) => (
                <option key={sucursal.id} value={sucursal.id}>{sucursal.nombre}</option>
              ))}
            </select>
          </div>
        </div>
        </div>
      <div className="w-full h-full overflow-y-auto">
        <div className="content-container">
          <div className="chart-container">
            <div data-progreso="Paso0" className="chart-layout">
              <div className="chart-header">
                <div className="chart-title">
                  Ingresos totales
                  <span className="inline-flex items-center">
                    <Tooltip
                      content={
                        <div className="text-black bg-white border border-blue-400 p-2 rounded text-left">
                          <span>Total ingresado en pesos.</span>
                          <br />
                          <span>Exluido cobros sin cargo y en dolares</span>
                        </div>
                      }
                    >
                      <img src={infoIcon} alt="Info" className="w-4 h-4 cursor-pointer ml-1" />
                    </Tooltip>
                  </span>
                </div>
              </div>
              <div className="mt-2 text-[#111] font-poppins text-2xl font-semibold leading-[150%] tracking-[-0.48px] flex items-center">
                ${ingresosTotales.toFixed(2)}
              </div>
              <div className="chart-body">
                <MovimientosChart />
              </div>
            </div>
          </div>
          <div className="payment-container">
            <div className="payment-layout">
              <div className="payment-header">
                <div className="payment-title">Ingresos por medios de pago</div>
                <button className="close-box" onClick={() => navigate('/cierre-de-caja')}>
                  <img className="close-icon" src={iconoCierreCaja} alt="Cierre de caja" />
                  <span className="close-text">Cierre de caja</span>
                </button>
              </div>
              <div className="payment-body">
                {mediosPagoResumen.map((medio) => (
                  <div className="payment-item" key={medio.id}>
                    <div className="payment-method">
                      <img src={medio.iconSrc} alt={medio.alt} className="payment-icon" />
                      <div className="payment-name">{medio.displayName}</div>
                    </div>
                    <div className="payment-details">
                      <div className="payment-amount">{medio.montoFormateado}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Contenedor de Últimos movimientos */}
        <div className="w-full p-8 bg-[#FDFDFD] rounded-lg border border-[#CDCDCD] flex flex-col justify-start items-start gap-8 mt-8">
          <div className="w-full flex flex-col justify-start items-start gap-6">
            <div className="w-full flex justify-between items-center">
              <div className="flex-1 text-[#383838] text-lg font-poppins font-semibold leading-7 break-words">
                Últimos movimientos
              </div>
              <button className="close-box" onClick={handleMovimientosYcom}>
                <img className="close-icon" src={iconoDescargar} alt="Descargar informe" />
                <span className="close-text" title='Movimientos y comisiones del día'>Descargar</span>
              </button>
            </div>
          </div>
          <div className="w-full h-[400px] overflow-y-auto"> {/* Habilitar scroll */}
            <TableListados headers={TABLE_HEAD} rows={filasMovimientos} />
            <div className="flex justify-center items-center mt-4">
              <div className="flex items-center mx-2">
                <input
                  type="number"
                  value={page}
                  onChange={handlePageChange}
                  className="w-12 text-center border rounded"
                />
                <span className="ml-2 font-bold">/ {totalPages}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Contenedor de Últimos cierres de caja */}
        <div className="w-full p-8 bg-[#FDFDFD] rounded-lg border border-[#CDCDCD] flex flex-col justify-start items-start gap-8 mt-8">
          <div className="w-full flex flex-col justify-start items-start gap-6">
            <div className="w-full flex justify-between items-center">
              <div className="flex-1 text-[#383838] text-lg font-poppins font-semibold leading-7 break-words">
                Últimos cierres de caja
              </div>
              {/*Si el usuario es admin puede descargar reporte de caja central*/}
              {user?.role == ROLES.ADMIN ? (
               <button className="close-box" onClick={() => setMostrarPopup(true)}>
                <img className="close-icon" src={iconoDescargar} alt="Descargar informe" />
                <span className="close-text">Descargar informe Caja Central</span>
              </button>):''}
            </div>
          </div>
          <div className="w-full h-[400px] overflow-y-auto">
            <TableListados
              headers={TABLE_HEAD_CIERRES}
              rows={filasCierres}
            />
          </div>
        </div>
        
      </div>
        </div>): (
          <div className="w-full h-full mt-4">
            <Loading />
            </div>)}
       {/* Popup para reporte Central */}
       {mostrarPopup && (
        <PopupReporteCentral
          fecha={fecha}
          setFecha={setFecha}
          onClose={() => setMostrarPopup(false)}
          onConfirm={handleGenerarReporte} // Mostrar mensaje de éxito y actualizar URL
        />
      )}
      {/* Popup para ver notas */}
      {verNotas && (
        <PopupNotas
          notas={notasSeleccionadas?.notas || ''}
          onClose={() => setVerNotas(false)}
        />
      )}
    </div>
  );
};

export default Caja;
