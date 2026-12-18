import { logError } from '../utils/logger';
import { useState, useEffect, useCallback } from 'react';
import type { ChangeEvent } from 'react';
import useCargarDatosMedicos from './useCargarDatosMedicos';
import { ListaTurnoFecha } from '../services/turnosFechaService';
import { TurnoCalendar } from '../models/TurnoCalendar';

export interface TurnoPorEstadoRow {
  Paciente: string;
  Sede: string;
  Contacto: string;
  Medico: string;
}

type EstadoFiltro =
  | 'Ausentes'
  | 'Sin confirmar'
  | 'Confirmados'
  | 'Cancelados'
  | 'No encontrados'
  | 'Reprogramados';

const FILTROS_ESTADO: Record<EstadoFiltro, (turno: TurnoCalendar) => boolean> = {
  Ausentes: (turno) => turno.asistio === false,
  'Sin confirmar': (turno) => turno.confirmado === false,
  Confirmados: (turno) => turno.confirmado === true,
  Cancelados: (turno) => turno.cancelado === true,
  'No encontrados': (turno) => turno.noEncontrado === true,
  Reprogramados: (turno) => turno.reprogramado === true,
};

const mapTurnoToRow = (turno: TurnoCalendar): TurnoPorEstadoRow => ({
  Paciente: turno.pacienteNombre,
  Sede: turno.sucursalNombre,
  Contacto: turno.pacienteCelular,
  Medico: turno.medicoNombre, // Concatenar nombre y apellido del médico
});

const coincideSedeYFecha = (
  turno: TurnoCalendar,
  sedeSeleccionada: string,
  fechaSeleccionada: string,
) => {
  const coincideSede = sedeSeleccionada
    ? turno.sucursalId === parseInt(sedeSeleccionada)
    : true;
  const coincideFecha = fechaSeleccionada
    ? turno.fechaHora.split('T')[0] === fechaSeleccionada
    : true;
  return coincideSede && coincideFecha;
};

const useTurnosPorEstado = () => {
  const { sucursales } = useCargarDatosMedicos(); // Obtener sucursales
  const [sedeSeleccionada, setSedeSeleccionada] = useState('');
  const [fechaSeleccionada, setFechaSeleccionada] = useState(new Date().toISOString().split('T')[0]); // Formato YYYY-MM-DD
  const [rows, setRows] = useState<TurnoPorEstadoRow[]>([]);
  const [turnos, setTurnos] = useState<TurnoCalendar[]>([]); // Guardar todos los turnos
  const [tituloListado, setTituloListado] = useState('Listado'); // Estado para el título dinámico
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [mensajesCopiados, setMensajesCopiados] = useState<{ [key: string]: boolean }>({});
  const [filtroActivo, setFiltroActivo] = useState<string>(''); // Estado para el filtro activo
  const [loading, setLoading] = useState(true); // Nuevo estado para loading

  useEffect(() => {
    const cargarDatos = async () => {
      try {
        setLoading(true); // Mostrar loading al iniciar carga
        const turnosData = await ListaTurnoFecha(
          new Date(fechaSeleccionada),
          new Date(new Date(fechaSeleccionada).setDate(new Date(fechaSeleccionada).getDate() + 1)),
        );
        setTurnos(turnosData); // Guardar todos los turnos
        const datos = turnosData.map(mapTurnoToRow);
        setRows(datos);
      } catch (error) {
        logError('Error al cargar datos:', error);
      } finally {
        setLoading(false); // Ocultar loading al finalizar
      }
    };

    cargarDatos();
  }, [fechaSeleccionada]);

  const filtrarTurnos = useCallback(() => {
    const turnosFiltrados = turnos.filter((turno) =>
      coincideSedeYFecha(turno, sedeSeleccionada, fechaSeleccionada),
    );

    const datosFiltrados = turnosFiltrados.map(async (turno) => mapTurnoToRow(turno));

    Promise.all(datosFiltrados).then(setRows);
  }, [sedeSeleccionada, fechaSeleccionada, turnos]);

  const aplicarFiltro = useCallback(
    (filtro: EstadoFiltro) => {
      setTituloListado(filtro);
      setFiltroActivo(filtro); // Establecer filtro activo
      const turnosFiltrados = turnos.filter(
        (turno) =>
          FILTROS_ESTADO[filtro](turno) &&
          coincideSedeYFecha(turno, sedeSeleccionada, fechaSeleccionada),
      );
      const datosFiltrados = turnosFiltrados.map(async (turno) => mapTurnoToRow(turno));

      Promise.all(datosFiltrados).then(setRows);
    },
    [sedeSeleccionada, fechaSeleccionada, turnos],
  );

  const filtrarPorAusentes = () => aplicarFiltro('Ausentes');

  /*const filtrarPorDuplicados = () => {
    setTituloListado('Duplicados');
    setFiltroActivo('Duplicados'); // Establecer filtro activo
    const turnosFiltrados = turnos.filter((turno) => {
      const coincideSede = sedeSeleccionada
        ? turno.sucursalId === parseInt(sedeSeleccionada)
        : true;
      const coincideFecha = fechaSeleccionada
        ? turno.fechaHora.split('T')[0] === fechaSeleccionada
        : true;
      return turno.turnosDuplicados && turno.turnosDuplicados.length > 0 && coincideSede && coincideFecha;
    });
    const datosFiltrados = turnosFiltrados.map(async (turno) => {
      const paciente = await obtenerPacientebyId(turno.pacienteId);
      const sucursal = await obtenerSucursalPorId(turno.sucursalId);
      return {
        Paciente: `${paciente.nombre} ${paciente.apellido}`,
        Sede: sucursal.nombre,
        Contacto: paciente.celular,
      };
    });

    Promise.all(datosFiltrados).then(setRows);
  };

  const filtrarPorCambioDeAgenda = () => {
    setTituloListado('Cambio de agenda');
    setFiltroActivo('Cambio de agenda'); // Establecer filtro activo
    const turnosFiltrados = turnos.filter((turno) => {
      const coincideSede = sedeSeleccionada
        ? turno.sucursalId === parseInt(sedeSeleccionada)
        : true;
      const coincideFecha = fechaSeleccionada
        ? turno.fechaHora.split('T')[0] === fechaSeleccionada
        : true;
      return turno.reprogramado === true && coincideSede && coincideFecha;
    });
    const datosFiltrados = turnosFiltrados.map(async (turno) => {
      const paciente = await obtenerPacientebyId(turno.pacienteId);
      const sucursal = await obtenerSucursalPorId(turno.sucursalId);
      return {
        Paciente: `${paciente.nombre} ${paciente.apellido}`,
        Sede: sucursal.nombre,
        Contacto: paciente.celular,
      };
    });

    Promise.all(datosFiltrados).then(setRows);
  };
*/
  const filtrarPorSinConfirmar = () => aplicarFiltro('Sin confirmar');
  const filtrarPorConfirmados = () => aplicarFiltro('Confirmados');
  const filtrarPorCancelados = () => aplicarFiltro('Cancelados');
  const filtrarPorNoEncontrados = () => aplicarFiltro('No encontrados');
  const filtrarPorReprogramados = () => aplicarFiltro('Reprogramados');

  useEffect(() => {
    filtrarTurnos();
  }, [filtrarTurnos]);

  const turnosPaginados = rows.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const totalPages = Math.ceil(rows.length / itemsPerPage);

  const handlePageChange = (e: ChangeEvent<HTMLInputElement>) => {
    const page = Math.max(1, Math.min(totalPages, parseInt(e.target.value, 10) || 1));
    setCurrentPage(page);
  };

  const handleItemsPerPageChange = (e: ChangeEvent<HTMLSelectElement>) => {
    setCurrentPage(1);
    setItemsPerPage(parseInt(e.target.value, 10));
  };

  const copiarAlPortapapeles = (texto: string, contacto: string) => {
    navigator.clipboard.writeText(texto).then(() => {
      setMensajesCopiados((prev) => ({ ...prev, [contacto]: true }));
      setTimeout(() => {
        setMensajesCopiados((prev) => ({ ...prev, [contacto]: false }));
      }, 2000);
    });
  };

  return {
    sucursales,
    sedeSeleccionada,
    setSedeSeleccionada,
    fechaSeleccionada,
    setFechaSeleccionada,
    rows,
    tituloListado,
    currentPage,
    itemsPerPage,
    totalPages,
    turnosPaginados,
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
  };
};

export default useTurnosPorEstado;
