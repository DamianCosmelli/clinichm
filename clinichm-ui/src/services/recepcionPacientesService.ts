import { ENDPOINTS } from '../api/endpoints';
import { RecepcionPacientes } from '../models/RecepcionPacientes';
import { request } from '../api/apiService';
import { RecepcionCalendar } from '../models/RecepcionCalendar';

export const ListaRecepcionPacientes = async (): Promise<RecepcionPacientes[]> => {
  const recepciones = await request<RecepcionPacientes[]>(ENDPOINTS.RECEPCION_PACIENTES);
  return recepciones.map((recepcion) => ({
    id: recepcion.id,
    pacienteId: recepcion.pacienteId,
    tratamientoId: recepcion.tratamientoId,
    medicoId: recepcion.medicoId,
    horaIngreso: recepcion.horaIngreso,
    horaAnestesia: recepcion.horaAnestesia,
    estadoRecepcion: recepcion.estadoRecepcion,
    esConsulta: recepcion.esConsulta,
    piso: recepcion.piso,
    sucursalId: recepcion.sucursalId,
    esRetoque: recepcion.esRetoque,
    motivoConsulta: recepcion.motivoConsulta,
    medicoNombre: recepcion.medicoNombre, // Agregar propiedad
    tratamientoNombre: recepcion.tratamientoNombre, // Agregar propiedad
  }));
};

export const crearRecepcionPaciente = (recepcion: Partial<RecepcionPacientes>): Promise<void> => {
  if (
    !recepcion.pacienteId ||
    !recepcion.tratamientoId ||
    !recepcion.medicoId ||
    !recepcion.horaIngreso
  ) {
    return Promise.reject(new Error('Faltan campos obligatorios en los datos de recepción.'));
  }

  return request<void>(ENDPOINTS.RECEPCION_PACIENTES, {
    method: 'POST',
    body: recepcion,
    parse: 'none',
  });
};

export const actualizarRecepcionPaciente = (
  id: number,
  recepcion: Partial<RecepcionPacientes>,
): Promise<void> =>
  request<void>(`${ENDPOINTS.RECEPCION_PACIENTES}/${id}`, {
    method: 'PUT',
    body: recepcion,
    parse: 'none',
  });

export const ListaRecepcionFecha = (start: Date): Promise<RecepcionCalendar[]> =>
  request<RecepcionCalendar[]>(`${ENDPOINTS.RECEPCION_PACIENTES}/paciente-fecha`, {
    query: { fecha: start.toISOString().substring(0, 10) },
  });

export const obtenerRecepcionbyId = (id: number): Promise<RecepcionPacientes> =>
  request<RecepcionPacientes>(`${ENDPOINTS.RECEPCION_PACIENTES}/${id}`);

export const obtenerRecepcionPorPacienteId = (pacienteId: number): Promise<RecepcionPacientes[]> =>
  request<RecepcionPacientes[]>(`${ENDPOINTS.RECEPCION_PACIENTES}/paciente/${pacienteId}`);
