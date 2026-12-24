import React from 'react';
//import { useNavigate } from 'react-router-dom'; // Importar useNavigate
import useTurnosPorEstado from '../../../hooks/useTurnosPorEstado';
import Loading from "../../common/Loading" ; // Componente de carga
import TableListados from '../../../components/common/TableListados'; // Componente de tabla
//import { obtenerTurnosPorPacienteId } from '../../../services/turnosService';
//import { obtenerPacientebyId } from '../../../services/pacientesService';
//import { obtenerSucursalPorId } from '../../../services/sucursalesService';
//import { obtenerMedicoPorId } from '../../../services/medicosService'; // Importar el servicio para obtener médicos
//import { Turno } from '../../../models/Turno'; // Importar el modelo Turno
import iconoAcciones from '../../../assets/iconoAcciones.svg'; // Icono de acciones
import iconoCopiar from '../../../assets/iconoCopiar.svg'; // Importar el ícono de copiar
import iconCheckDorado from '../../../assets/icon-check-dorado.svg'; // Importar el ícono de check dorado
//import BotonConIcono from '../../../components/common/BotonConIcono';
//import iconoExportar from '../../../assets/icono-cierreCaja.svg'; 


const TurnosPorEstado: React.FC = () => {
  //const navigate = useNavigate(); // Inicializar useNavigate
  const {
    sucursales,
    sedeSeleccionada,
    setSedeSeleccionada,
    fechaSeleccionada,
    setFechaSeleccionada,
    tituloListado,
    currentPage,
    itemsPerPage,
    totalPages,
    turnosPaginados: turnosFiltrados,
    mensajesCopiados,
    filtroActivo,
    loading,
    filtrarPorAusentes,
    filtrarPorSinConfirmar,
    filtrarPorConfirmados,
    filtrarPorCancelados,
    filtrarPorNoEncontrados,
    filtrarPorReprogramados,
    handlePageChange,
    handleItemsPerPageChange,
    copiarAlPortapapeles,
  } = useTurnosPorEstado();

  // Mostrar pantalla de carga si no hay sucursales o si está cargando
  if (!sucursales.length || loading) {
    return <Loading />;
  }

  return (
    <div className="w-full h-[calc(100vh-180px)] relative overflow-hidden overflow-y-auto font-poppins">
      <div className="w-full mt-4">
        {/* Subtabs */}
        {/* <div className="flex gap-4 border-b border-gray-300 pb-2 items-start">
          <button
            className={`text-sm font-poppins px-4 py-2 rounded ${
              activeTab === 'TurnosPorEstado' ? 'font-bold text-[#85673B] bg-gray-200' : 'text-gray-500'
            }`}
            onClick={() => setActiveTab('TurnosPorEstado')}
          >
            Turnos por estado
          </button>
          <button
            className={`text-sm font-poppins px-4 py-2 rounded ${
              activeTab === 'TurnosAfectados' ? 'font-bold text-[#85673B] bg-gray-200' : 'text-gray-500'
            }`}
            onClick={() => setActiveTab('TurnosAfectados')}
          >
            Turnos afectados
          </button>
        </div> */}
        {/* Contenido de las subtabs */}
        <div className="mt-4">
          {/* {activeTab === 'TurnosPorEstado' && ( */}
            <div>
              
              {/*<div className="flex justify-end">
         <BotonConIcono
            label="Exportar"
            iconSrc={iconoExportar}
            className="bg-[#D69E41] text-white hover:bg-opacity-90 -mt-10"
            onClick={() => navigate('/crear-medico')} // Navegar a la página de creación de médico
          />
        </div>*/} 
              <div className="flex w-full h-full mt-4">
                {/* Filtros */}
                <div className="w-1/3 h-214 p-6 bg-[#FDFDFD] rounded-l-lg border border-[#85673B] flex flex-col gap-4 font-poppins">
                  <div className="text-lg font-semibold text-[#111111] font-poppins">Ordenar por fecha y sede</div>
                  <div className="w-full flex flex-col gap-4">
                   
                    {/* Filtro de fecha */}
                    <div className="dropdown-caja">
                      <input
                        type="date"
                        className="dropdown-select font-poppins"
                        value={fechaSeleccionada}
                        onChange={(e) => setFechaSeleccionada(e.target.value)}
                      />
                    </div>
                  </div>
                   {/* Filtro de sede */}
                    <div className="dropdown-caja">
                      <select
                        className="dropdown-select font-poppins"
                        value={sedeSeleccionada}
                        onChange={(e) => setSedeSeleccionada(e.target.value)}
                      >
                        <option value="">Todas las sedes</option>
                        {sucursales.map((sucursal) => (
                          <option key={sucursal.id} value={sucursal.id.toString()}>
                            {sucursal.nombre}
                          </option>
                        ))}
                      </select>
                    </div>

                  {/* Filtros por estado */}
                  <div className="mt-6">
                    <div className="w-full rounded-lg overflow-hidden font-poppins">
                      {/* Encabezado */}
                      <div className="bg-[rgba(0,91,75,0.15)] text-center text-black py-2 font-poppins">
                        Por estado
                      </div>
                      {/* Filas */}
                      <div
                        className={`flex justify-between items-center border-b border-gray-300 px-4 py-2 cursor-pointer font-poppins ${
                          filtroActivo === 'Ausentes' ? 'bg-[rgba(214,158,65,0.20)]' : ''
                        }`}
                        onClick={filtrarPorAusentes}
                      >
                        <span className="font-bold">Ausentes</span>
                        <img
                          src={iconoAcciones}
                          alt="Acciones"
                          title="Ver detalles de Ausentes"
                          className="cursor-pointer w-5 h-5"
                        />
                      </div>
                      <div
                        className={`flex justify-between items-center border-b border-gray-300 px-4 py-2 cursor-pointer font-poppins ${
                          filtroActivo === 'Sin confirmar' ? 'bg-[rgba(214,158,65,0.20)]' : ''
                        }`}
                        onClick={filtrarPorSinConfirmar}
                      >
                        <span className="font-bold">Sin confirmar</span>
                        <img
                          src={iconoAcciones}
                          alt="Acciones"
                          title="Ver detalles de Sin confirmar"
                          className="cursor-pointer w-5 h-5"
                        />
                      </div>
                      <div
                        className={`flex justify-between items-center border-b border-gray-300 px-4 py-2 cursor-pointer font-poppins ${
                          filtroActivo === 'Confirmados' ? 'bg-[rgba(214,158,65,0.20)]' : ''
                        }`}
                        onClick={filtrarPorConfirmados}
                      >
                        <span className="font-bold">Confirmados</span>
                        <img
                          src={iconoAcciones}
                          alt="Acciones"
                          title="Ver detalles de Confirmados"
                          className="cursor-pointer w-5 h-5"
                        />
                      </div>
                      <div
                        className={`flex justify-between items-center border-b border-gray-300 px-4 py-2 cursor-pointer font-poppins ${
                          filtroActivo === 'Cancelados' ? 'bg-[rgba(214,158,65,0.20)]' : ''
                        }`}
                        onClick={filtrarPorCancelados}
                      >
                        <span className="font-bold">Cancelados</span>
                        <img
                          src={iconoAcciones}
                          alt="Acciones"
                          title="Ver detalles de Cancelados"
                          className="cursor-pointer w-5 h-5"
                        />
                      </div>
                      <div
                        className={`flex justify-between items-center px-4 py-2 cursor-pointer font-poppins ${
                          filtroActivo === 'No encontrados' ? 'bg-[rgba(214,158,65,0.20)]' : ''
                        }`}
                        onClick={filtrarPorNoEncontrados}
                      >
                        <span className="font-bold">No encontrados</span>
                        <img
                          src={iconoAcciones}
                          alt="Acciones"
                          title="Ver detalles de No encontrados"
                          className="cursor-pointer w-5 h-5"
                        />
                      </div>
                      <div
                        className={`flex justify-between items-center px-4 py-2 cursor-pointer font-poppins ${
                          filtroActivo === 'Reprogramados' ? 'bg-[rgba(214,158,65,0.20)]' : ''
                        }`}
                        onClick={filtrarPorReprogramados}
                      >
                        <span className="font-bold">Reprogramados</span>
                        <img
                          src={iconoAcciones}
                          alt="Acciones"
                          title="Ver detalles de Reprogramados"
                          className="cursor-pointer w-5 h-5"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Listado */}
                <div className="w-2/3 h-214 p-6 bg-gradient-to-b from-[rgba(214,158,65,0.20)] to-[rgba(214,158,65,0.20)] bg-[#FDFDFD] rounded-r-lg border border-[#85673B] flex flex-col gap-4 font-poppins">
                  <div className="flex justify-between items-center">
                    <div className="text-lg font-semibold text-[#111111] font-poppins">{tituloListado}</div>
                    <div className="dropdown-container mb-4">
                      <div className="dropdown-caja">
                        <select
                          className="dropdown-select font-poppins"
                          value={itemsPerPage}
                          onChange={handleItemsPerPageChange}
                        >
                          <option value={10}>mostrar 10</option>
                          <option value={20}>mostrar 20</option>
                          <option value={30}>mostrar 30</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  {/* Contenedor con scroll para la tabla, altura dinámica */}
                  <div className={`overflow-y-auto ${turnosFiltrados.length > itemsPerPage ? 'max-h-[420px]' : ''}`}>
                    <TableListados 
                      headers={['Paciente', 'Medico', 'Sede', 'Contacto']}
                      rows={turnosFiltrados.map(row => ({
                        ...row,
                        Paciente: (
                          <div className="flex justify-center items-center">
                            {row.Paciente}
                          </div>
                        ),
                        Medico: ( // Renderizar el nombre del médico
                          <div className="flex justify-center items-center">
                            {row.Medico}
                          </div>
                        ),
                        Sede: (
                          <div className="flex justify-center items-center">
                            {row.Sede}
                          </div>
                        ),
                        Contacto: (
                          <div className="flex justify-center items-center gap-2">
                            {mensajesCopiados[row.Contacto] ? (
                              <div className="flex items-center gap-2">
                                <img
                                  src={iconCheckDorado}
                                  alt="Check"
                                  className="w-4 h-4"
                                />
                                <div className="flex flex-col justify-center text-[#85673B] text-[14px] font-poppins font-semibold leading-[19.6px] break-words">
                                  Número copiado
                                </div>
                              </div>
                            ) : (
                              <>
                                <img
                                  src={iconoCopiar}
                                  alt="Copiar"
                                  className="cursor-pointer w-4 h-4"
                                  onClick={() => copiarAlPortapapeles(row.Contacto, row.Contacto)}
                                />
                                <div className="flex flex-col justify-center text-[#85673B] text-[14px] font-poppins font-semibold leading-[19.6px] break-words">
                                  {row.Contacto}
                                </div>
                              </>
                            )}
                          </div>
                        ),
                      }))}
                    />
                  </div>
                  {/* El paginador siempre visible debajo de la tabla */}
                  <div className="flex justify-center items-center mt-4">
                    <div className="flex items-center mx-2">
                      <input
                        type="number"
                        value={currentPage}
                        onChange={handlePageChange}
                        className="w-12 text-center border rounded"
                      />
                      <span className="ml-2 font-bold">/ {totalPages}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          {/* )}
          {activeTab === 'TurnosAfectados' && (
            <TurnosAfectados /> // Usar el nuevo componente
          )} */}
        </div>
      </div>
    </div>
  );
};

export default TurnosPorEstado;

