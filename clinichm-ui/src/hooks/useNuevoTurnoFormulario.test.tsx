import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, renderHook, waitFor } from '@testing-library/react';
import type { FormEvent, ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext, AuthContextProps } from '../utils/authContext';
import FormularioNuevoTurno from '../components/Turnos/FormularioNuevoTurno';
import { useNuevoTurnoFormulario } from './useNuevoTurnoFormulario';

const mocks = vi.hoisted(() => ({
  medicosDisponiblesAgenda: vi.fn(),
  buscarPacientePorDNI: vi.fn(),
  obtenerPacientebyId: vi.fn(),
  crearPacienteNuevoTurno: vi.fn(),
  actualizarPaciente: vi.fn(),
  guardarTurno: vi.fn(),
  actualizarTurno: vi.fn(),
}));

const opciones = vi.hoisted(() => ({
  opcionesTratamiento: [{ id: 3, nombreTratamiento: 'Limpieza' }],
  opcionesUsuarios: [{ id: 7, nombre: 'Ana Recepcion' }],
  opcionesMedicos: [
    { id: 3, nombre: 'Dr Tres' },
    { id: 1, nombre: 'Dr Uno' },
    { id: 2, nombre: 'Dr Dos' },
  ],
  opcionesSucursales: [{ id: 1, nombre: 'Centro' }],
  opcionesestados: [
    { id: 1, estado: 'Confirmado' },
    { id: 2, estado: 'Sin Confirmar' },
    { id: 3, estado: 'Cancelado' },
    { id: 4, estado: 'Reprogramado' },
    { id: 5, estado: 'Numero No Encontrado' },
  ],
}));

vi.mock('../services/agendaService', () => ({
  medicosDisponiblesAgenda: mocks.medicosDisponiblesAgenda,
}));

vi.mock('../services/pacientesService', () => ({
  buscarPacientePorDNI: mocks.buscarPacientePorDNI,
  obtenerPacientebyId: mocks.obtenerPacientebyId,
  crearPacienteNuevoTurno: mocks.crearPacienteNuevoTurno,
  actualizarPaciente: mocks.actualizarPaciente,
}));

vi.mock('../services/turnosService', () => ({
  guardarTurno: mocks.guardarTurno,
  actualizarTurno: mocks.actualizarTurno,
}));

vi.mock('./useCargarDropdownTurnoNuevo', () => ({
  useCargarDropdownTurnoNuevo: () => opciones,
}));

const authValue = {
  user: {
    name: 'Ana Recepcion',
    role: 'Recepcion',
    sucursal: 'Centro',
    usuarioId: '7',
    usuarioData: {
      id: 7,
      userName: 'arecepcion',
      nombre: 'Ana',
      apellido: 'Recepcion',
      rolId: 2,
      celular: '',
      sucursalID: 1,
    },
    permissions: [],
  },
  login: vi.fn(),
  logout: vi.fn(),
  isAuthorized: () => true,
} as AuthContextProps;

const wrapper = ({ children }: { children: ReactNode }) => (
  <MemoryRouter>
    <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
  </MemoryRouter>
);

const fillRequiredFields = (
  setValue: ReturnType<typeof useNuevoTurnoFormulario>['setValue'],
) => {
  setValue('nombreApellido', 'Juan Perez');
  setValue('celular', '1155555555');
  setValue('tratamiento', '3');
  setValue('fecha', '2026-12-20');
  setValue('horario', '10:00');
  setValue('profesionalOEquipo', '2');
  setValue('sede', '1');
};

describe('useNuevoTurnoFormulario', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.medicosDisponiblesAgenda.mockResolvedValue([]);
    mocks.buscarPacientePorDNI.mockResolvedValue(null);
    mocks.obtenerPacientebyId.mockResolvedValue({
      id: 10,
      dni: '12345678',
      nombre: 'Juan',
      apellido: 'Perez',
      celular: '1155555555',
    });
    mocks.crearPacienteNuevoTurno.mockResolvedValue({ id: 99 });
    mocks.actualizarPaciente.mockResolvedValue({});
    mocks.guardarTurno.mockResolvedValue({});
    mocks.actualizarTurno.mockResolvedValue({});
  });

  it('assigns the logged user as the appointment registrar when there is no appointment to edit', async () => {
    const { result } = renderHook(() => useNuevoTurnoFormulario({ setMensajeExito: vi.fn() }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.watch('turnoAsignadoPor')).toBe('7'));
  });

  it('keeps the doctor dropdown disabled until date, time and branch are set', async () => {
    const { result } = renderHook(() => useNuevoTurnoFormulario({ setMensajeExito: vi.fn() }), {
      wrapper,
    });

    expect(result.current.dropdownMedicoHabilitado).toBe(false);
    expect(result.current.medicosDisponibles).toEqual(opciones.opcionesMedicos);

    act(() => {
      result.current.setValue('fecha', '2026-12-20');
      result.current.setValue('horario', '10:00');
    });

    await waitFor(() => expect(result.current.dropdownMedicoHabilitado).toBe(false));
    expect(mocks.medicosDisponiblesAgenda).not.toHaveBeenCalled();
  });

  it('filters available doctors by agenda ids, keeps the mandatory doctor and sorts by id', async () => {
    mocks.medicosDisponiblesAgenda.mockResolvedValue([{ medicoId: 3 }, { medicoId: 2 }]);
    const { result } = renderHook(() => useNuevoTurnoFormulario({ setMensajeExito: vi.fn() }), {
      wrapper,
    });

    act(() => {
      result.current.setValue('fecha', '2026-12-20');
      result.current.setValue('horario', '10:00');
      result.current.setValue('sede', '1');
    });

    await waitFor(() => expect(result.current.dropdownMedicoHabilitado).toBe(true));

    expect(mocks.medicosDisponiblesAgenda).toHaveBeenCalledWith(new Date('2026-12-20'), 10, 1);
    expect(result.current.medicosDisponibles.map((medico) => medico.id)).toEqual([1, 2, 3]);
  });

  it('fills name and phone from the DNI lookup and locks the name field', async () => {
    mocks.buscarPacientePorDNI.mockResolvedValue({
      id: 10,
      dni: '12345678',
      nombre: 'Juan',
      apellido: 'Perez',
      celular: '1155555555',
    });
    const { result } = renderHook(() => useNuevoTurnoFormulario({ setMensajeExito: vi.fn() }), {
      wrapper,
    });

    const input = document.createElement('input');
    input.value = '12a345678';

    await act(async () => {
      await result.current.handleDocumentoInput({
        target: input,
      } as unknown as FormEvent<HTMLInputElement>);
    });

    expect(input.value).toBe('12345678');
    expect(mocks.buscarPacientePorDNI).toHaveBeenCalledWith('12345678');
    expect(result.current.watch('nombreApellido')).toBe('Juan Perez');
    expect(result.current.watch('celular')).toBe('1155555555');
    expect(result.current.nombreEditable).toBe(false);
  });

  it('clears name and phone and unlocks the name field when the DNI is unknown', async () => {
    mocks.buscarPacientePorDNI.mockResolvedValue(null);
    const { result } = renderHook(() => useNuevoTurnoFormulario({ setMensajeExito: vi.fn() }), {
      wrapper,
    });

    act(() => {
      result.current.setValue('nombreApellido', 'Old Name');
      result.current.setValue('celular', '1100000000');
    });

    const input = document.createElement('input');
    input.value = '99999999';

    await act(async () => {
      await result.current.handleDocumentoInput({
        target: input,
      } as unknown as FormEvent<HTMLInputElement>);
    });

    expect(result.current.watch('nombreApellido')).toBe('');
    expect(result.current.watch('celular')).toBe('');
    expect(result.current.nombreEditable).toBe(true);
  });

  it('does not call the services when the form is invalid', async () => {
    const { result } = renderHook(() => useNuevoTurnoFormulario({ setMensajeExito: vi.fn() }), {
      wrapper,
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(mocks.guardarTurno).not.toHaveBeenCalled();
    expect(mocks.buscarPacientePorDNI).not.toHaveBeenCalled();
    expect(result.current.errors.nombreApellido?.message).toBe(
      'El nombre y apellido es obligatorio',
    );
  });

  it('creates the patient from the phone when the DNI is unknown and books the appointment', async () => {
    const setMensajeExito = vi.fn();
    const { result } = renderHook(() => useNuevoTurnoFormulario({ setMensajeExito }), { wrapper });

    act(() => {
      fillRequiredFields(result.current.setValue);
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(mocks.crearPacienteNuevoTurno).toHaveBeenCalledWith(
      expect.objectContaining({
        dni: '55555555',
        nombre: 'Juan',
        apellido: 'Perez',
        celular: '1155555555',
      }),
    );
    expect(mocks.guardarTurno).toHaveBeenCalledWith(
      expect.objectContaining({
        fechaHora: '2026-12-20T10:00',
        medicoId: 2,
        sucursalId: 1,
        pacienteId: 99,
        tratamientoId: 3,
        usuarioRegistroId: 7,
        asistio: false,
      }),
    );
    expect(setMensajeExito).toHaveBeenCalledWith('Turno agendado');
    expect(result.current.watch('nombreApellido')).toBe('');
    expect(result.current.watch('turnoAsignadoPor')).toBe('7');
  });

  it('updates the existing patient phone before booking when it changed', async () => {
    mocks.buscarPacientePorDNI.mockResolvedValue({
      id: 10,
      dni: '12345678',
      nombre: 'Juan',
      apellido: 'Perez',
      celular: '1100000000',
    });
    const { result } = renderHook(() => useNuevoTurnoFormulario({ setMensajeExito: vi.fn() }), {
      wrapper,
    });

    act(() => {
      fillRequiredFields(result.current.setValue);
      result.current.setValue('documento', '12345678');
    });

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(mocks.actualizarPaciente).toHaveBeenCalledWith(
      10,
      expect.objectContaining({ celular: '1155555555', dni: '12345678' }),
    );
    expect(mocks.crearPacienteNuevoTurno).not.toHaveBeenCalled();
    expect(mocks.guardarTurno).toHaveBeenCalled();
  });

  it('prefills the form from the appointment and updates it without touching the patient', async () => {
    const setMensajeExito = vi.fn();
    const turno = {
      id: 5,
      pacienteId: 10,
      medicoId: 2,
      sucursalId: 1,
      tratamientoId: 3,
      usuarioRegistroId: 7,
      fechaHora: '2026-12-20T10:00:00',
      confirmado: true,
    };
    const { result } = renderHook(() => useNuevoTurnoFormulario({ setMensajeExito, turno }), {
      wrapper,
    });

    await waitFor(() => expect(result.current.watch('documento')).toBe('12345678'));
    expect(result.current.watch('nombreApellido')).toBe('Juan Perez');
    expect(result.current.watch('celular')).toBe('1155555555');
    expect(result.current.watch('profesionalOEquipo')).toBe('2');
    expect(result.current.watch('sede')).toBe('1');
    expect(result.current.watch('estadoTurno')).toBe('1');
    expect(result.current.watch('fecha')).toBe('2026-12-20');
    expect(result.current.watch('horario')).toBe('10:00:00');

    await act(async () => {
      await result.current.onSubmit();
    });

    expect(mocks.actualizarPaciente).not.toHaveBeenCalled();
    expect(mocks.actualizarTurno).toHaveBeenCalledWith(
      5,
      expect.objectContaining({
        fechaHora: '2026-12-20T10:00:00',
        medicoId: 2,
        sucursalId: 1,
        tratamientoId: 3,
        usuarioRegistroId: 7,
        asistio: false,
        confirmado: true,
      }),
    );
    expect(setMensajeExito).toHaveBeenCalledWith('Turno actualizado');
  });

  it('renders the create form with the original field order and dropdowns', () => {
    const { container } = render(
      <MemoryRouter>
        <AuthContext.Provider value={authValue}>
          <FormularioNuevoTurno setMensajeExito={vi.fn()} />
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    const labels = Array.from(container.querySelectorAll('label')).map(
      (label) => label.textContent,
    );
    expect(labels).toEqual([
      'Número de Documento',
      'Nombre y Apellido *',
      'Celular',
      'Tratamiento *',
      'Turno asignado por *',
      'Fecha *',
      'Horario *',
      'Sede *',
      'Medico *',
    ]);

    const placeholders = Array.from(container.querySelectorAll('input')).map(
      (input) => input.getAttribute('placeholder'),
    );
    expect(placeholders).toEqual([
      'Ingrese el número de documento',
      'Ingrese el nombre y apellido',
      'Ingrese el número de celular',
      null,
      null,
    ]);

    const selects = Array.from(container.querySelectorAll('select'));
    expect(selects).toHaveLength(4);
    expect(selects[1]).toBeDisabled();
    expect(Array.from(selects[3].options).map((option) => option.textContent)).toEqual([
      'Seleccione un médico',
      'Seleccione fecha, horario y sede',
    ]);

    const buttons = Array.from(container.querySelectorAll('button')).map(
      (button) => button.textContent?.trim(),
    );
    expect(buttons).toEqual(['Agendar']);
  });

  it('renders the edit form with the status dropdown, delete action and disabled document', async () => {
    const turno = {
      id: 5,
      pacienteId: 10,
      medicoId: 2,
      sucursalId: 1,
      tratamientoId: 3,
      usuarioRegistroId: 7,
      fechaHora: '2026-12-20T10:00:00',
      confirmado: true,
    };
    const { container } = render(
      <MemoryRouter>
        <AuthContext.Provider value={authValue}>
          <FormularioNuevoTurno setMensajeExito={vi.fn()} turno={turno} />
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    await waitFor(() =>
      expect(
        (container.querySelector('input[name="documento"]') as HTMLInputElement).value,
      ).toBe('12345678'),
    );

    const labels = Array.from(container.querySelectorAll('label')).map(
      (label) => label.textContent,
    );
    expect(labels[9]).toBe('Estado Turno *');

    const documento = container.querySelector('input[name="documento"]');
    expect(documento).toBeDisabled();
    expect(
      container.textContent,
    ).toContain(
      'Si se registro el turno sin documento, se tomará el número de celular como DNI.',
    );

    const buttons = Array.from(container.querySelectorAll('button')).map(
      (button) => button.textContent?.trim(),
    );
    expect(buttons).toEqual(['Eliminar', 'Guardar']);
  });
});
