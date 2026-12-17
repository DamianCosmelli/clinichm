import { ENDPOINTS } from '../api/endpoints';
import { TurnoCalendar } from '../models/TurnoCalendar';
import { request } from '../api/apiService';

export const ListaTurnoFecha = (start: Date, end: Date): Promise<TurnoCalendar[]> =>
  request<TurnoCalendar[]>(ENDPOINTS.TURNOS_FECHA, {
    query: {
      fechaDesde: start.toISOString().substring(0, 10),
      fechaHasta: end.toISOString().substring(0, 10),
    },
  });
