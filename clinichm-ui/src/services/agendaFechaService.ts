import { ENDPOINTS } from '../api/endpoints';
import { AgendaCalendar } from '../models/AgendaCalendar';
import { request } from '../api/apiService';

export const ListaAgendaFecha = (start: Date, end: Date): Promise<AgendaCalendar[]> =>
  request<AgendaCalendar[]>(ENDPOINTS.AGENDA_FECHA, {
    query: {
      fechaDesde: start.toISOString().substring(0, 10),
      fechaHasta: end.toISOString().substring(0, 10),
    },
  });
