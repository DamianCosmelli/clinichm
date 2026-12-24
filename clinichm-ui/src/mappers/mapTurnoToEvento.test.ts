import { describe, expect, it } from 'vitest';
import { mapTurnoToEvento } from './mapTurnoToEvento';
import { TurnoCalendar } from '../models/TurnoCalendar';

const baseTurno: TurnoCalendar = {
  id: 7,
  fechaHora: '2025-05-19T12:00:00.000Z',
  medicoId: 1,
  sucursalId: 2,
  pacienteId: 3,
  tratamientoId: 4,
  usuarioRegistroId: 5,
  asistio: false,
  cancelado: false,
  noEncontrado: false,
  medicoNombre: 'Dra. Gomez',
  sucursalNombre: 'Centro',
  pacienteNombre: 'Ana Perez',
  pacienteCelular: '1100000000',
  pacienteEmail: 'ana@example.com',
  tratamientoNombre: 'Limpieza',
};

describe('mapTurnoToEvento', () => {
  it('maps the turn into a 30-minute calendar event', async () => {
    const evento = await mapTurnoToEvento(baseTurno);

    expect(evento.id).toBe(7);
    expect(evento.paciente).toBe('Ana Perez');
    expect(evento.paciciente_telefono).toBe('1100000000');
    expect(evento.paciente_email).toBe('ana@example.com');
    expect(evento.medico).toBe('Dra. Gomez');
    expect(evento.tratamiento).toBe('Limpieza');
    expect(evento.sucursal).toBe('Centro');
    expect(evento.start).toEqual(new Date('2025-05-19T12:00:00.000Z'));
    expect(evento.end.getTime() - evento.start.getTime()).toBe(30 * 60 * 1000);
    expect(evento.otrosTurnos).toBeUndefined();
  });

  it('copies the duplicate turns when the backend sends them', async () => {
    const duplicados = [{ id: 8, fecha: '2025-05-20T12:00:00.000Z' }];

    const evento = await mapTurnoToEvento({ ...baseTurno, turnosDuplicados: duplicados });

    expect(evento.otrosTurnos).toEqual(duplicados);
    // Es una copia: mutar el evento no debe tocar la respuesta original.
    expect(evento.otrosTurnos).not.toBe(duplicados);
  });

  it('derives the estado from the flags in precedence order', async () => {
    const cases: Array<[Partial<TurnoCalendar>, string]> = [
      [{}, 'Sin Confirmar'],
      [{ confirmado: true }, 'Confirmado'],
      [{ reprogramado: true, confirmado: true }, 'Confirmado'],
      [{ reprogramado: true }, 'Reprogramado'],
      [{ cancelado: true, reprogramado: true }, 'Reprogramado'],
      [{ cancelado: true }, 'Cancelado'],
      [{ noEncontrado: true, cancelado: true }, 'Cancelado'],
      [{ noEncontrado: true }, 'Numero No Encontrado'],
    ];

    for (const [overrides, expected] of cases) {
      const evento = await mapTurnoToEvento({ ...baseTurno, ...overrides });
      expect(evento.estado, JSON.stringify(overrides)).toBe(expected);
    }
  });
});
