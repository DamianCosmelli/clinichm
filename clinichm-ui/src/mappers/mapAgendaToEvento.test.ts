import { describe, expect, it } from 'vitest';
import { mapAgendaToEvento } from './mapAgendaToEvento';
import { AgendaCalendar } from '../models/AgendaCalendar';

const baseAgenda: AgendaCalendar = {
  id: 11,
  fechaInicio: '2025-05-19T09:00:00.000Z',
  fechaFin: '2025-05-19T17:00:00.000Z',
  medicoId: 1,
  sucursalId: 2,
  medicoNombre: 'Dr. Suarez',
  sucursalNombre: 'Sede Norte',
};

describe('mapAgendaToEvento', () => {
  it('keeps the agenda range instead of forcing a fixed duration', async () => {
    const evento = await mapAgendaToEvento(baseAgenda);

    expect(evento.id).toBe(11);
    expect(evento.medico).toBe('Dr. Suarez');
    expect(evento.sucursal).toBe('Sede Norte');
    expect(evento.start).toEqual(new Date('2025-05-19T09:00:00.000Z'));
    expect(evento.end).toEqual(new Date('2025-05-19T17:00:00.000Z'));
    expect(evento.end.getTime() - evento.start.getTime()).toBe(8 * 60 * 60 * 1000);
  });

  it('forwards the raw ISO strings the calendar needs to re-render', async () => {
    const evento = await mapAgendaToEvento(baseAgenda);

    expect(evento.fechaInicio).toBe(baseAgenda.fechaInicio);
    expect(evento.fechaFin).toBe(baseAgenda.fechaFin);
  });
});
