import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChangeEvent } from 'react';
import useTurnosPorEstado from './useTurnosPorEstado';
import type { TurnoCalendar } from '../models/TurnoCalendar';

const { listaTurnoFecha, logErrorMock } = vi.hoisted(() => ({
  listaTurnoFecha: vi.fn(),
  logErrorMock: vi.fn(),
}));

vi.mock('../services/turnosFechaService', () => ({
  ListaTurnoFecha: (...args: unknown[]) => listaTurnoFecha(...args),
}));

vi.mock('../utils/logger', () => ({
  logError: (...args: unknown[]) => logErrorMock(...args),
}));

vi.mock('./useCargarDatosMedicos', () => ({
  default: () => ({
    sucursales: [
      { id: 1, nombre: 'Centro', direccion: 'Calle 1', ciudad: 'CABA', codigoPostal: '1000' },
      { id: 2, nombre: 'Norte', direccion: 'Calle 2', ciudad: 'CABA', codigoPostal: '1001' },
    ],
  }),
}));

const today = new Date().toISOString().split('T')[0];

const createTurno = (id: number, overrides: Partial<TurnoCalendar> = {}): TurnoCalendar => ({
  id,
  fechaHora: `${today}T10:00:00`,
  medicoId: 1,
  sucursalId: 1,
  pacienteId: id,
  tratamientoId: 1,
  usuarioRegistroId: 1,
  confirmado: true,
  reprogramado: false,
  asistio: true,
  cancelado: false,
  noEncontrado: false,
  medicoNombre: `Medico ${id}`,
  sucursalNombre: `Sede ${id}`,
  pacienteNombre: `Paciente ${id}`,
  pacienteCelular: `Cel ${id}`,
  pacienteEmail: `p${id}@x.com`,
  tratamientoNombre: 'Tratamiento',
  ...overrides,
});

const rowFor = (id: number) => ({
  Paciente: `Paciente ${id}`,
  Sede: `Sede ${id}`,
  Contacto: `Cel ${id}`,
  Medico: `Medico ${id}`,
});

const filterTurnos = () => [
  createTurno(1, { asistio: false, confirmado: true }),
  createTurno(2, { asistio: true, confirmado: false }),
  createTurno(3, { asistio: true, confirmado: true }),
  createTurno(4, { asistio: true, confirmado: true, cancelado: true }),
  createTurno(5, { asistio: true, confirmado: true, noEncontrado: true }),
  createTurno(6, { asistio: true, confirmado: true, reprogramado: true }),
  createTurno(7, { asistio: false, confirmado: true, sucursalId: 2 }),
  createTurno(8, { asistio: false, confirmado: true, fechaHora: '2026-01-01T10:00:00' }),
];

type FilterHandler =
  | 'filtrarPorAusentes'
  | 'filtrarPorSinConfirmar'
  | 'filtrarPorConfirmados'
  | 'filtrarPorCancelados'
  | 'filtrarPorNoEncontrados'
  | 'filtrarPorReprogramados';

const filters: { label: string; handler: FilterHandler; ids: number[] }[] = [
  { label: 'Ausentes', handler: 'filtrarPorAusentes', ids: [1, 7] },
  { label: 'Sin confirmar', handler: 'filtrarPorSinConfirmar', ids: [2] },
  { label: 'Confirmados', handler: 'filtrarPorConfirmados', ids: [1, 3, 4, 5, 6, 7] },
  { label: 'Cancelados', handler: 'filtrarPorCancelados', ids: [4] },
  { label: 'No encontrados', handler: 'filtrarPorNoEncontrados', ids: [5] },
  { label: 'Reprogramados', handler: 'filtrarPorReprogramados', ids: [6] },
];

describe('useTurnosPorEstado', () => {
  afterEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it('loads turnos on mount and maps them to rows in order', async () => {
    const turnos = [
      createTurno(1, {
        pacienteNombre: 'Ana',
        sucursalNombre: 'Centro',
        pacienteCelular: '111',
        medicoNombre: 'Dra. Uno',
      }),
      createTurno(2, {
        pacienteNombre: 'Beto',
        sucursalNombre: 'Norte',
        pacienteCelular: '222',
        medicoNombre: 'Dr. Dos',
      }),
    ];
    listaTurnoFecha.mockResolvedValue(turnos);

    const { result } = renderHook(() => useTurnosPorEstado());

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    await waitFor(() =>
      expect(result.current.rows).toEqual([
        { Paciente: 'Ana', Sede: 'Centro', Contacto: '111', Medico: 'Dra. Uno' },
        { Paciente: 'Beto', Sede: 'Norte', Contacto: '222', Medico: 'Dr. Dos' },
      ]),
    );
    expect(result.current.tituloListado).toBe('Listado');
    expect(result.current.filtroActivo).toBe('');
    expect(result.current.sucursales).toHaveLength(2);
    expect(listaTurnoFecha).toHaveBeenCalledTimes(1);
    const [start, end] = listaTurnoFecha.mock.calls[0] as [Date, Date];
    expect(start.toISOString().slice(0, 10)).toBe(today);
    const expectedEnd = new Date(today);
    expectedEnd.setUTCDate(expectedEnd.getUTCDate() + 1);
    expect(end.toISOString().slice(0, 10)).toBe(expectedEnd.toISOString().slice(0, 10));
  });

  it('logs the error and clears loading when the turnos request fails', async () => {
    const error = new Error('500');
    listaTurnoFecha.mockRejectedValue(error);

    const { result } = renderHook(() => useTurnosPorEstado());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(logErrorMock).toHaveBeenCalledWith('Error al cargar datos:', error);
    expect(result.current.rows).toEqual([]);
  });

  it.each(filters)(
    'applies the $label filter with its title and mapped rows',
    async ({ label, handler, ids }) => {
      listaTurnoFecha.mockResolvedValue(filterTurnos());

      const { result } = renderHook(() => useTurnosPorEstado());

      await waitFor(() => expect(result.current.rows).toHaveLength(7));

      act(() => {
        result.current[handler]();
      });

      expect(result.current.tituloListado).toBe(label);
      expect(result.current.filtroActivo).toBe(label);
      await waitFor(() => expect(result.current.rows).toEqual(ids.map(rowFor)));
    },
  );

  it('filters loaded turnos by sede and selected date', async () => {
    listaTurnoFecha.mockResolvedValue(filterTurnos());

    const { result } = renderHook(() => useTurnosPorEstado());

    await waitFor(() => expect(result.current.rows).toEqual([1, 2, 3, 4, 5, 6, 7].map(rowFor)));

    act(() => {
      result.current.setSedeSeleccionada('1');
    });
    await waitFor(() => expect(result.current.rows).toEqual([1, 2, 3, 4, 5, 6].map(rowFor)));
    expect(result.current.tituloListado).toBe('Listado');
    expect(result.current.filtroActivo).toBe('');
    expect(listaTurnoFecha).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.setSedeSeleccionada('2');
    });
    await waitFor(() => expect(result.current.rows).toEqual([7].map(rowFor)));

    act(() => {
      result.current.setSedeSeleccionada('');
    });
    await waitFor(() => expect(result.current.rows).toEqual([1, 2, 3, 4, 5, 6, 7].map(rowFor)));

    listaTurnoFecha.mockResolvedValueOnce([
      createTurno(9, { fechaHora: '2026-01-15T10:00:00' }),
      createTurno(10, { fechaHora: '2026-01-16T10:00:00' }),
    ]);

    act(() => {
      result.current.setFechaSeleccionada('2026-01-15');
    });

    await waitFor(() => expect(result.current.rows).toEqual([9].map(rowFor)));
    expect(listaTurnoFecha).toHaveBeenCalledTimes(2);
    const [start] = listaTurnoFecha.mock.calls[1] as [Date, Date];
    expect(start.toISOString().slice(0, 10)).toBe('2026-01-15');
  });

  it('paginates rows, clamps manual page input and resets to page 1 on page size change', async () => {
    const turnos = Array.from({ length: 25 }, (_, index) => createTurno(index + 1));
    listaTurnoFecha.mockResolvedValue(turnos);

    const { result } = renderHook(() => useTurnosPorEstado());

    await waitFor(() => expect(result.current.rows).toHaveLength(25));

    expect(result.current.currentPage).toBe(1);
    expect(result.current.itemsPerPage).toBe(10);
    expect(result.current.totalPages).toBe(3);
    expect(result.current.turnosPaginados).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(rowFor));

    act(() => {
      result.current.handlePageChange({ target: { value: '2' } } as ChangeEvent<HTMLInputElement>);
    });
    expect(result.current.currentPage).toBe(2);
    expect(result.current.turnosPaginados).toEqual(
      [11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map(rowFor),
    );

    act(() => {
      result.current.handlePageChange({ target: { value: '99' } } as ChangeEvent<HTMLInputElement>);
    });
    expect(result.current.currentPage).toBe(3);
    expect(result.current.turnosPaginados).toEqual([21, 22, 23, 24, 25].map(rowFor));

    act(() => {
      result.current.handlePageChange({ target: { value: '' } } as ChangeEvent<HTMLInputElement>);
    });
    expect(result.current.currentPage).toBe(1);

    act(() => {
      result.current.handlePageChange({ target: { value: '0' } } as ChangeEvent<HTMLInputElement>);
    });
    expect(result.current.currentPage).toBe(1);

    act(() => {
      result.current.handlePageChange({ target: { value: '2' } } as ChangeEvent<HTMLInputElement>);
      result.current.handleItemsPerPageChange({
        target: { value: '20' },
      } as ChangeEvent<HTMLSelectElement>);
    });
    expect(result.current.currentPage).toBe(1);
    expect(result.current.itemsPerPage).toBe(20);
    expect(result.current.totalPages).toBe(2);
    expect(result.current.turnosPaginados).toEqual(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20].map(rowFor),
    );
    expect(listaTurnoFecha).toHaveBeenCalledTimes(1);
  });

  it('marks a contact as copied and resets it after 2000 ms', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      writable: true,
      value: { writeText },
    });
    listaTurnoFecha.mockResolvedValue([]);

    const { result } = renderHook(() => useTurnosPorEstado());

    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      result.current.copiarAlPortapapeles('texto-111', '111');
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledWith('texto-111');
    expect(result.current.mensajesCopiados).toEqual({ '111': true });

    act(() => {
      vi.advanceTimersByTime(1999);
    });
    expect(result.current.mensajesCopiados).toEqual({ '111': true });

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.mensajesCopiados).toEqual({ '111': false });
  });
});
