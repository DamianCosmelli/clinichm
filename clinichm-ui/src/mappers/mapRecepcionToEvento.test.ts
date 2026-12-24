import { describe, expect, it } from 'vitest';
import { mapRecepcionToEvento } from './mapRecepcionToEvento';
import { RecepcionCalendar } from '../models/RecepcionCalendar';

const baseRecepcion: RecepcionCalendar = {
  id: 21,
  pacienteId: 3,
  pacienteNombre: 'Ana Perez',
  pacienteDNI: '30111222',
  pacienteCelular: '1100000000',
  pacienteMail: 'ana@example.com',
  tratamientoId: 4,
  tratamientoNombre: 'Limpieza',
  medicoId: 1,
  medicoNombre: 'Dra. Gomez',
  sucursalId: 2,
  sucursal: 'Centro',
  horaIngreso: '2025-05-19T10:00:00.000Z',
  piso: 1,
  estadoRecepcion: 'En espera',
  motivoConsulta: 'Control',
  esConsulta: false,
  esRetoque: false,
};

describe('mapRecepcionToEvento', () => {
  it('maps the reception into a 30-minute event with the registry floor', async () => {
    const evento = await mapRecepcionToEvento(baseRecepcion);

    expect(evento.id).toBe(21);
    expect(evento.paciente).toBe('Ana Perez');
    expect(evento.pacienteDNI).toBe('30111222');
    expect(evento.medico).toBe('Dra. Gomez');
    expect(evento.tratamiento).toBe('Limpieza');
    expect(evento.piso).toBe('Piso 1');
    expect(evento.pisoNumero).toBe(1);
    expect(evento.start).toEqual(new Date('2025-05-19T10:00:00.000Z'));
    expect(evento.end.getTime() - evento.start.getTime()).toBe(30 * 60 * 1000);
  });

  it('labels the second floor for any piso other than 1', async () => {
    const evento = await mapRecepcionToEvento({ ...baseRecepcion, piso: 2 });

    expect(evento.piso).toBe('Piso 2');
    expect(evento.pisoNumero).toBe(2);
  });

  it('derives the motivo from the flags, then from the free text', async () => {
    const consulta = await mapRecepcionToEvento({ ...baseRecepcion, esConsulta: true, esRetoque: true });
    expect(consulta.motivoConsulta).toBe('Consulta');

    const retoque = await mapRecepcionToEvento({ ...baseRecepcion, esRetoque: true });
    expect(retoque.motivoConsulta).toBe('Retoque');

    const texto = await mapRecepcionToEvento({ ...baseRecepcion, motivoConsulta: 'Control' });
    expect(texto.motivoConsulta).toBe('Control');

    const vacio = await mapRecepcionToEvento({ ...baseRecepcion, motivoConsulta: '' });
    expect(vacio.motivoConsulta).toBe('');
  });
});
