import { ENDPOINTS } from '../api/endpoints';
import { Turno } from '../models/Turno';
import { request } from '../api/apiService';

export const guardarTurno = (turno: Turno): Promise<Turno> =>
  request<Turno>(ENDPOINTS.TURNOS, {
    method: 'POST',
    body: turno,
  });

/**
 * Turnos de un paciente. El listado ahora pagina en el servidor, así que se pide una página
 * amplia; la función hoy no tiene consumidores activos.
 */
export const obtenerTurnosPorPacienteId = async (pacienteId: number): Promise<Turno[]> => {
  const data = await request<{ items?: Turno[] }>(ENDPOINTS.TURNOS, {
    query: { pacienteId, pageSize: 100 },
  });
  return Array.isArray(data?.items) ? data.items : [];
};

export const actualizarTurno = (id: number, turnoData: Turno): Promise<Turno> =>
  request<Turno>(`${ENDPOINTS.TURNOS}/${id}`, {
    method: 'PUT',
    body: turnoData,
  });

export const obtenerTurnobyId = (id: number): Promise<Turno> =>
  request<Turno>(`${ENDPOINTS.TURNOS}/${id}`);

export const obtenerTurnosAfectados = (): Promise<Turno[]> =>
  request<Turno[]>(ENDPOINTS.TURNOS_AFECTADOS);

export const actualizarConResolucion = (turnoId: number): Promise<void> =>
  request<void>(`${ENDPOINTS.TURNOS_AFECTADOS}/${turnoId}/con-resolucion`, {
    method: 'PUT',
    parse: 'none',
  });

export const obtenerTurnosRangoFecha = (
  fechaDesde: string,
  fechaHasta: string,
): Promise<Turno[]> =>
  request<Turno[]>(`${ENDPOINTS.TURNOS}/rango-fecha`, {
    query: { fechaDesde, fechaHasta },
  });
