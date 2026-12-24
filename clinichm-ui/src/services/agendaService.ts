import { ENDPOINTS } from '../api/endpoints';
import { Agenda } from '../models/Agenda';
import { request } from '../api/apiService';

export const guardarAgenda = (agenda: Agenda): Promise<Agenda> =>
  request<Agenda>(ENDPOINTS.AGENDA_MEDICA, {
    method: 'POST',
    body: agenda,
  });

export const medicosDisponiblesAgenda = (
  fecha: Date,
  hora: number,
  sede: number,
): Promise<Array<{ medicoId: number }>> =>
  request<Array<{ medicoId: number }>>(`${ENDPOINTS.AGENDA_MEDICA}/medico-disponibles`, {
    query: {
      fechaDesde: fecha.toISOString().substring(0, 10),
      fechaHasta: fecha.toISOString().substring(0, 10),
      hora,
      sucursalId: sede,
    },
  });

export const obtenerAgendabyId = (id: number): Promise<Agenda> =>
  request<Agenda>(`${ENDPOINTS.AGENDA_MEDICA}/${id}`);

export const actualizarAgenda = (id: number, agendaData: Agenda): Promise<Agenda> =>
  request<Agenda>(`${ENDPOINTS.AGENDA_MEDICA}/${id}`, {
    method: 'PUT',
    body: agendaData,
  });
