import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ChangeEvent, ReactNode } from 'react';
import { useFormularioRecepcionDatos } from './useFormularioRecepcionDatos';
import { AuthContext, type User } from '../utils/authContext';
import { ROLES } from '../utils/roles';

const listaSucursales = vi.fn();
const listaTratamientos = vi.fn();
const listaMedicos = vi.fn();
const buscarPacientePorDNI = vi.fn();
const crearPacienteNuevoTurno = vi.fn();
const actualizarPaciente = vi.fn();
const crearRecepcionPaciente = vi.fn();
const medicosDisponiblesAgenda = vi.fn();
const navigateMock = vi.fn();

vi.mock('../services/sucursalesService', () => ({
  ListaSucursales: () => listaSucursales(),
}));

vi.mock('../services/tratamientosService', () => ({
  ListaTratamientos: () => listaTratamientos(),
}));

vi.mock('../services/medicosService', () => ({
  ListaMedicos: () => listaMedicos(),
}));

vi.mock('../services/pacientesService', () => ({
  buscarPacientePorDNI: (dni: string) => buscarPacientePorDNI(dni),
  crearPacienteNuevoTurno: (paciente: unknown) => crearPacienteNuevoTurno(paciente),
  actualizarPaciente: (id: number, paciente: unknown) => actualizarPaciente(id, paciente),
}));

vi.mock('../services/recepcionPacientesService', () => ({
  crearRecepcionPaciente: (recepcion: unknown) => crearRecepcionPaciente(recepcion),
}));

vi.mock('../services/agendaService', () => ({
  medicosDisponiblesAgenda: (fecha: Date, hora: number, sede: number) =>
    medicosDisponiblesAgenda(fecha, hora, sede),
}));

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => navigateMock };
});

const sucursales = [
  { id: 1, nombre: 'Centro', direccion: 'Calle 1', ciudad: 'CABA', codigoPostal: '1000' },
  { id: 2, nombre: 'Flores', direccion: 'Calle 2', ciudad: 'CABA', codigoPostal: '1400' },
];

const tratamientos = [
  {
    id: 10,
    nombreTratamiento: 'Botox',
    descripcion: '',
    precioEfectivo: 1,
    precioOtrosMediosDePago: 1,
    comision: 0,
    comisionEncargado: 0,
    comisionEspecial: 0,
  },
];

const medicos = [
  { id: 1, nombre: 'Marta', apellido: 'Obligatoria', matricula: 'M1', sucursalId: 1 },
  { id: 2, nombre: 'Ana', apellido: 'Perez', matricula: 'M2', sucursalId: 1 },
  { id: 3, nombre: 'Luis', apellido: 'Gomez', matricula: 'M3', sucursalId: 1 },
];

const adminUser: User = {
  name: 'admin',
  role: ROLES.ADMIN,
  sucursal: 'Centro',
  usuarioId: '1',
  usuarioData: {
    id: 1,
    userName: 'admin',
    nombre: 'Admin',
    apellido: 'Root',
    rolId: 1,
    celular: '',
    sucursalID: 1,
  },
  permissions: [],
};

const recepcionUser: User = {
  ...adminUser,
  name: 'recepcion',
  role: ROLES.RECEPCION,
  sucursal: 'Flores',
  usuarioData: { ...adminUser.usuarioData, id: 2, userName: 'recepcion', sucursalID: 2 },
};

const authValue = (user: User | null) => ({
  user,
  login: async () => false,
  logout: async () => {},
  isAuthorized: () => false,
});

const setMensajeExito = vi.fn();

const renderRecepcionHook = (user: User | null = adminUser) =>
  renderHook(() => useFormularioRecepcionDatos({ setMensajeExito }), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <AuthContext.Provider value={authValue(user)}>{children}</AuthContext.Provider>
    ),
  });

const changeEvent = (value: string) =>
  ({ target: { value } }) as unknown as ChangeEvent<HTMLInputElement>;

const submitData = {
  dni: '12345678',
  nombreApellido: 'Ana Perez Gomez',
  celular: '1155555555',
  email: 'ana@example.com',
  direccion: 'Calle 123',
  codigoPostal: '1000',
  metodoCaptacion: 'Instagram',
  fecha: '2026-12-18',
  horaLlegada: '10:30',
  sede: 'Centro',
  motivo: 'Consulta',
  tratamiento: 'Botox',
  medico: 'Ana Perez',
  piso: '1',
};

const waitForCatalogs = async (result: {
  current: ReturnType<typeof useFormularioRecepcionDatos>;
}) => {
  await waitFor(() => expect(result.current.sedes).toEqual(sucursales));
};

describe('useFormularioRecepcionDatos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listaSucursales.mockResolvedValue(sucursales);
    listaTratamientos.mockResolvedValue(tratamientos);
    listaMedicos.mockResolvedValue(medicos);
    medicosDisponiblesAgenda.mockResolvedValue([]);
    buscarPacientePorDNI.mockResolvedValue(null);
    crearPacienteNuevoTurno.mockResolvedValue({ id: 55 });
    actualizarPaciente.mockResolvedValue({ id: 9 });
    crearRecepcionPaciente.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it('loads sedes, tratamientos and medicos and prefills fecha and horaLlegada', async () => {
    const { result } = renderRecepcionHook();

    await waitForCatalogs(result);

    expect(result.current.tratamientos).toEqual(tratamientos);
    expect(result.current.medicos).toEqual(medicos);
    expect(result.current.watch('fecha')).toBe(new Date().toISOString().split('T')[0]);
    expect(result.current.watch('horaLlegada')).toMatch(/^\d{2}:\d{2}$/);
  });

  it('auto-selects the branch of a non-admin user', async () => {
    const { result } = renderRecepcionHook(recepcionUser);

    await waitForCatalogs(result);

    expect(result.current.watch('sede')).toBe('Flores');
  });

  it('keeps the dropdown disabled until fecha, hora and sede are complete', async () => {
    const { result } = renderRecepcionHook();

    await waitForCatalogs(result);
    expect(result.current.dropdownMedicoHabilitado).toBe(false);

    act(() => {
      result.current.setValue('fecha', '2026-12-18');
    });

    await waitFor(() => expect(result.current.dropdownMedicoHabilitado).toBe(false));
  });

  it('filters available doctors and always keeps the mandatory doctor', async () => {
    medicosDisponiblesAgenda.mockResolvedValue([{ medicoId: 2 }]);
    const { result } = renderRecepcionHook();

    await waitForCatalogs(result);

    act(() => {
      result.current.setValue('fecha', '2026-12-18');
      result.current.setValue('horaLlegada', '10:30');
      result.current.setValue('sede', 'Centro');
    });

    await waitFor(() => expect(result.current.dropdownMedicoHabilitado).toBe(true));

    expect(medicosDisponiblesAgenda).toHaveBeenCalledWith(new Date('2026-12-18'), 10, 1);
    expect(result.current.medicosDisponibles.map((medico) => medico.id)).toEqual([1, 2]);
  });

  it('keeps only the mandatory doctor when availability lookup fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    medicosDisponiblesAgenda.mockRejectedValue(new Error('500'));
    const { result } = renderRecepcionHook();

    await waitForCatalogs(result);

    act(() => {
      result.current.setValue('fecha', '2026-12-18');
      result.current.setValue('horaLlegada', '10:30');
      result.current.setValue('sede', 'Centro');
    });

    await waitFor(() => expect(result.current.dropdownMedicoHabilitado).toBe(true));

    expect(result.current.medicosDisponibles.map((medico) => medico.id)).toEqual([1]);
    expect(errorSpy).toHaveBeenCalled();
  });

  it('filters the DNI and fills the patient fields when the DNI exists', async () => {
    buscarPacientePorDNI.mockResolvedValue({
      id: 9,
      nombre: 'Ana',
      apellido: 'Perez',
      celular: '1155555555',
      email: 'ana@example.com',
      direccion: 'Calle 1',
      codigoPostal: '1000',
      medioPublicidad: 'Instagram',
    });
    const { result } = renderRecepcionHook();

    await waitForCatalogs(result);

    await act(async () => {
      await result.current.handleDniChange(changeEvent('12-345-678'));
    });

    expect(buscarPacientePorDNI).toHaveBeenCalledWith('12345678');
    expect(result.current.watch('dni')).toBe('12345678');
    expect(result.current.watch('nombreApellido')).toBe('Ana Perez');
    expect(result.current.watch('celular')).toBe('1155555555');
    expect(result.current.watch('email')).toBe('ana@example.com');
    expect(result.current.watch('direccion')).toBe('Calle 1');
    expect(result.current.watch('codigoPostal')).toBe('1000');
    expect(result.current.watch('metodoCaptacion')).toBe('Instagram');
    expect(result.current.paciente).toMatchObject({ id: 9 });
  });

  it('clears the patient fields when the DNI does not exist', async () => {
    buscarPacientePorDNI.mockResolvedValue(null);
    const { result } = renderRecepcionHook();

    await waitForCatalogs(result);

    act(() => {
      result.current.setValue('celular', '111');
      result.current.setValue('email', 'old@example.com');
    });

    await act(async () => {
      await result.current.handleDniChange(changeEvent('87654321'));
    });

    expect(result.current.paciente).toBeNull();
    expect(result.current.watch('celular')).toBe('');
    expect(result.current.watch('email')).toBe('');
  });

  it('does not look up the DNI when the name is already typed', async () => {
    const { result } = renderRecepcionHook();

    await waitForCatalogs(result);

    act(() => {
      result.current.setValue('nombreApellido', 'Ana Perez');
    });

    await act(async () => {
      await result.current.handleDniChange(changeEvent('12345678'));
    });

    expect(buscarPacientePorDNI).not.toHaveBeenCalled();
    expect(result.current.watch('dni')).toBe('12345678');
  });

  it('blocks the submit through the schema when required fields are missing', async () => {
    const { result } = renderRecepcionHook();

    await waitForCatalogs(result);

    await act(async () => {
      await result.current.handleSubmit(result.current.onSubmit)();
    });

    expect(result.current.errors.dni?.message).toBe('El DNI es obligatorio');
    expect(buscarPacientePorDNI).not.toHaveBeenCalled();
    expect(crearRecepcionPaciente).not.toHaveBeenCalled();
  });

  it('creates a new patient and the reception, then navigates and clears the message', async () => {
    const { result } = renderRecepcionHook();

    await waitForCatalogs(result);
    vi.useFakeTimers();

    await act(async () => {
      await result.current.onSubmit(submitData);
    });

    expect(buscarPacientePorDNI).toHaveBeenCalledWith('12345678');
    expect(crearPacienteNuevoTurno).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: 'Ana',
        apellido: 'Perez Gomez',
        celular: '1155555555',
        email: 'ana@example.com',
        dni: '12345678',
        medioPublicidad: 'Instagram',
      }),
    );
    expect(crearRecepcionPaciente).toHaveBeenCalledWith(
      expect.objectContaining({
        pacienteId: 55,
        tratamientoId: 10,
        medicoId: 2,
        sucursalId: 1,
        estadoRecepcion: 'En Espera',
        esConsulta: true,
        esRetoque: false,
        piso: '1',
        motivoConsulta: 'Consulta',
        horaIngreso: '2026-12-18T10:30:00',
      }),
    );
    expect(setMensajeExito).toHaveBeenCalledWith('Paciente creado y atención registrada');
    expect(result.current.watch('nombreApellido')).toBe('');

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(navigateMock).toHaveBeenCalledWith('/recepcion');

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(setMensajeExito).toHaveBeenCalledWith(null);
  });

  it('reuses an existing patient found by DNI instead of creating one', async () => {
    buscarPacientePorDNI.mockResolvedValue({
      id: 42,
      nombre: 'Ana',
      apellido: 'Perez',
      celular: '111',
      dni: '12345678',
    });
    const { result } = renderRecepcionHook();

    await waitForCatalogs(result);
    vi.useFakeTimers();

    await act(async () => {
      await result.current.onSubmit(submitData);
    });

    expect(crearPacienteNuevoTurno).not.toHaveBeenCalled();
    expect(crearRecepcionPaciente).toHaveBeenCalledWith(
      expect.objectContaining({ pacienteId: 42 }),
    );
    expect(setMensajeExito).toHaveBeenCalledWith('Atención registrada');
  });

  it('updates the loaded patient before registering the reception when data changed', async () => {
    const existing = {
      id: 9,
      nombre: 'Ana',
      apellido: 'Perez',
      celular: '111',
      email: 'old@example.com',
      direccion: 'Old',
      codigoPostal: '1000',
    };
    buscarPacientePorDNI.mockResolvedValue(existing);
    const { result } = renderRecepcionHook();

    await waitForCatalogs(result);
    await act(async () => {
      await result.current.handleDniChange(changeEvent('12345678'));
    });
    vi.useFakeTimers();

    await act(async () => {
      await result.current.onSubmit({ ...submitData, celular: '222', email: 'new@example.com' });
    });

    expect(actualizarPaciente).toHaveBeenCalledWith(
      9,
      expect.objectContaining({
        nombre: 'Ana',
        apellido: 'Perez Gomez',
        celular: '222',
        email: 'new@example.com',
        dni: '12345678',
      }),
    );
    expect(crearPacienteNuevoTurno).not.toHaveBeenCalled();
    expect(crearRecepcionPaciente).toHaveBeenCalledWith(
      expect.objectContaining({ pacienteId: 9 }),
    );
    expect(setMensajeExito).toHaveBeenCalledWith('Atención registrada');
  });

  it('does not update the loaded patient when the data is unchanged', async () => {
    const existing = {
      id: 9,
      nombre: 'Ana',
      apellido: 'Perez',
      celular: '111',
      email: 'same@example.com',
      direccion: 'Same',
      codigoPostal: '1000',
    };
    buscarPacientePorDNI.mockResolvedValue(existing);
    const { result } = renderRecepcionHook();

    await waitForCatalogs(result);
    await act(async () => {
      await result.current.handleDniChange(changeEvent('12345678'));
    });
    vi.useFakeTimers();

    await act(async () => {
      await result.current.onSubmit({
        ...submitData,
        celular: '111',
        email: 'same@example.com',
        direccion: 'Same',
        codigoPostal: '1000',
      });
    });

    expect(actualizarPaciente).not.toHaveBeenCalled();
    expect(crearRecepcionPaciente).toHaveBeenCalledWith(
      expect.objectContaining({ pacienteId: 9 }),
    );
  });

  it('logs the failure and skips navigation when registering the reception fails', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    crearRecepcionPaciente.mockRejectedValue(new Error('boom'));
    const { result } = renderRecepcionHook();

    await waitForCatalogs(result);
    vi.useFakeTimers();

    await act(async () => {
      await result.current.onSubmit(submitData);
    });

    expect(errorSpy).toHaveBeenCalled();
    expect(navigateMock).not.toHaveBeenCalled();
  });
});
