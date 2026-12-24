import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, isApiError } from '../api/ApiError';
import * as agendaFechaService from './agendaFechaService';
import * as agendaService from './agendaService';
import * as authService from './authService';
import * as categoriaProdService from './categoriaProdService';
import * as cierreCajaService from './cierreCajaService';
import * as eliminarService from './eliminarService';
import * as empleadosService from './empleadosService';
import * as estadoTurnosService from './estadoTurnosService';
import * as medicoByIdService from './medicoByIdService';
import * as medicosService from './medicosService';
import * as mediosDePagoService from './mediosDePagoService';
import * as movimientoCajaService from './MovimientoCajaService';
import * as pacientesByIdService from './pacientesByIdService';
import * as pacientesService from './pacientesService';
import * as pagoDeComisionesService from './pagoDeComisionesService';
import * as productosService from './productosService';
import * as recepcionPacientesService from './recepcionPacientesService';
import * as rolesComisionService from './rolesComisionService';
import * as rolesService from './rolesService';
import * as stockService from './stockService';
import * as sucursalByIdService from './sucursalByIdService';
import * as sucursalesService from './sucursalesService';
import * as tratamientoByIdService from './tratamientoByIdService';
import * as tratamientosService from './tratamientosService';
import * as turnosFechaService from './turnosFechaService';
import * as turnosService from './turnosService';
import * as usuarioAuditService from './usuarioAuditService';
import * as usuariosService from './usuariosService';
import type { MovimientoCaja } from '../models/MovimientoCaja';
import type { Paciente } from '../models/Paciente';
import type { Pago } from '../models/Pagos';
import type { Turno } from '../models/Turno';

const stubNotFound = () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      statusText: 'Not Found',
      json: async () => ({ message: 'Recurso no encontrado' }),
    }),
  );
};

const paciente: Paciente = { nombre: 'Ana', apellido: 'Perez', celular: '1', dni: '30111222' };
const movimientoCaja = {} as MovimientoCaja;
const pago = {} as Pago;
const turno = {} as Turno;

const started = new Date('2026-01-01');
const ended = new Date('2026-01-02');

/**
 * S8: cada servicio delega en `request<T>`, así que un 404 de la API llega al llamador como
 * `ApiError` con su `status`, sin `if (!response.ok) throw` repetido en el servicio.
 */
const cases: Array<[string, () => Promise<unknown>]> = [
  ['agendaFechaService.ListaAgendaFecha', () => agendaFechaService.ListaAgendaFecha(started, ended)],
  [
    'agendaService.guardarAgenda',
    () =>
      agendaService.guardarAgenda({ fechaInicio: '', fechaFin: '', medicoId: 1, sucursalId: 1 }),
  ],
  [
    'agendaService.medicosDisponiblesAgenda',
    () => agendaService.medicosDisponiblesAgenda(started, 9, 1),
  ],
  ['agendaService.obtenerAgendabyId', () => agendaService.obtenerAgendabyId(1)],
  [
    'agendaService.actualizarAgenda',
    () =>
      agendaService.actualizarAgenda(1, {
        fechaInicio: '',
        fechaFin: '',
        medicoId: 1,
        sucursalId: 1,
      }),
  ],
  ['authService.login', () => authService.login('ana', 'Abcdefgh1234')],
  ['authService.logout', () => authService.logout()],
  ['authService.fetchCurrentUser', () => authService.fetchCurrentUser()],
  ['authService.changePassword', () => authService.changePassword('old', 'new')],
  ['categoriaProdService.ListaCategoriasProd', () => categoriaProdService.ListaCategoriasProd()],
  ['cierreCajaService.fetchCierresCaja', () => cierreCajaService.fetchCierresCaja()],
  ['cierreCajaService.ObtenerCierreCajaInfo', () => cierreCajaService.ObtenerCierreCajaInfo(1)],
  [
    'cierreCajaService.generarInformeCierreCaja',
    () => cierreCajaService.generarInformeCierreCaja(1),
  ],
  [
    'cierreCajaService.procesarCierreDiario',
    () => cierreCajaService.procesarCierreDiario({ idSucursal: 1, fechaHora: '2026-01-01' }),
  ],
  ['cierreCajaService.obtenerCierreCaja', () => cierreCajaService.obtenerCierreCaja(1)],
  [
    'cierreCajaService.generarInformeCajaCentral',
    () => cierreCajaService.generarInformeCajaCentral('2026-01-01'),
  ],
  [
    'cierreCajaService.cambiarMetodoPagoComision',
    () => cierreCajaService.cambiarMetodoPagoComision(1),
  ],
  ['eliminarService.deleteEntidad', () => eliminarService.deleteEntidad('Pacientes', 1)],
  ['empleadosService.ListaEmpleados', () => empleadosService.ListaEmpleados()],
  ['empleadosService.obtenerEmpleadoPorId', () => empleadosService.obtenerEmpleadoPorId(1)],
  ['empleadosService.crearEmpleado', () => empleadosService.crearEmpleado({})],
  ['empleadosService.actualizarEmpleado', () => empleadosService.actualizarEmpleado(1, {})],
  ['estadoTurnosService.ListaEstadosTurno', () => estadoTurnosService.ListaEstadosTurno()],
  ['medicoByIdService.MedicoById', () => medicoByIdService.MedicoById(1)],
  ['medicosService.ListaMedicos', () => medicosService.ListaMedicos()],
  ['medicosService.obtenerMedicoPorId', () => medicosService.obtenerMedicoPorId(1)],
  ['medicosService.crearMedico', () => medicosService.crearMedico({})],
  ['medicosService.actualizarMedico', () => medicosService.actualizarMedico(1, {})],
  ['mediosDePagoService.fetchMediosDePago', () => mediosDePagoService.fetchMediosDePago()],
  [
    'MovimientoCajaService.crearMovimientoCaja',
    () => movimientoCajaService.crearMovimientoCaja(movimientoCaja),
  ],
  ['MovimientoCajaService.fetchMovimientosCaja', () => movimientoCajaService.fetchMovimientosCaja()],
  ['MovimientoCajaService.fetchResumenCaja', () => movimientoCajaService.fetchResumenCaja()],
  [
    'MovimientoCajaService.fetchMovimientosDeCierre',
    () => movimientoCajaService.fetchMovimientosDeCierre(1),
  ],
  ['MovimientoCajaService.crearPago', () => movimientoCajaService.crearPago(pago)],
  [
    'MovimientoCajaService.generarInformeMovimientosyCom',
    () => movimientoCajaService.generarInformeMovimientosyCom(1),
  ],
  ['pacientesByIdService.PacienteById', () => pacientesByIdService.PacienteById(1)],
  ['pacientesService.crearPacienteNuevoTurno', () => pacientesService.crearPacienteNuevoTurno(paciente)],
  ['pacientesService.actualizarPaciente', () => pacientesService.actualizarPaciente(1, paciente)],
  ['pacientesService.obtenerPacientes', () => pacientesService.obtenerPacientes()],
  [
    'pacientesService.obtenerEstadisticasPacientes',
    () => pacientesService.obtenerEstadisticasPacientes(),
  ],
  ['pacientesService.obtenerPacientebyId', () => pacientesService.obtenerPacientebyId(1)],
  [
    'pacientesService.obtenerPacientesSoloConsulto',
    () => pacientesService.obtenerPacientesSoloConsulto(),
  ],
  [
    'pacientesService.obtenerPacientesSinVisitaEnUltimosMeses',
    () => pacientesService.obtenerPacientesSinVisitaEnUltimosMeses(3),
  ],
  [
    'pagoDeComisionesService.obtenerPagoDeComisionesPorCierreCaja',
    () => pagoDeComisionesService.obtenerPagoDeComisionesPorCierreCaja(1),
  ],
  ['productosService.ListaProductos', () => productosService.ListaProductos()],
  ['productosService.actualizarProducto', () => productosService.actualizarProducto(1, {})],
  ['productosService.crearProducto', () => productosService.crearProducto({})],
  ['productosService.obtenerProductoPorId', () => productosService.obtenerProductoPorId(1)],
  [
    'recepcionPacientesService.ListaRecepcionPacientes',
    () => recepcionPacientesService.ListaRecepcionPacientes(),
  ],
  [
    'recepcionPacientesService.crearRecepcionPaciente',
    () =>
      recepcionPacientesService.crearRecepcionPaciente({
        pacienteId: 1,
        tratamientoId: 1,
        medicoId: 1,
        horaIngreso: '2026-01-01T10:00:00',
      }),
  ],
  [
    'recepcionPacientesService.actualizarRecepcionPaciente',
    () => recepcionPacientesService.actualizarRecepcionPaciente(1, {}),
  ],
  [
    'recepcionPacientesService.ListaRecepcionFecha',
    () => recepcionPacientesService.ListaRecepcionFecha(started),
  ],
  [
    'recepcionPacientesService.obtenerRecepcionbyId',
    () => recepcionPacientesService.obtenerRecepcionbyId(1),
  ],
  [
    'recepcionPacientesService.obtenerRecepcionPorPacienteId',
    () => recepcionPacientesService.obtenerRecepcionPorPacienteId(1),
  ],
  ['rolesComisionService.ListaRolesComision', () => rolesComisionService.ListaRolesComision()],
  ['rolesService.ListaRoles', () => rolesService.ListaRoles()],
  ['stockService.ListaStock', () => stockService.ListaStock()],
  ['stockService.obtenerStockPorId', () => stockService.obtenerStockPorId(1)],
  ['stockService.crearStock', () => stockService.crearStock({})],
  ['stockService.actualizarStock', () => stockService.actualizarStock(1, {})],
  ['stockService.generarReporteStock', () => stockService.generarReporteStock()],
  ['sucursalByIdService.SucursalById', () => sucursalByIdService.SucursalById(1)],
  ['sucursalesService.ListaSucursales', () => sucursalesService.ListaSucursales()],
  ['sucursalesService.obtenerSucursalPorId', () => sucursalesService.obtenerSucursalPorId(1)],
  ['sucursalesService.crearSucursal', () => sucursalesService.crearSucursal({})],
  ['sucursalesService.actualizarSucursal', () => sucursalesService.actualizarSucursal(1, {})],
  ['tratamientoByIdService.TratamientoById', () => tratamientoByIdService.TratamientoById(1)],
  ['tratamientosService.ListaTratamientos', () => tratamientosService.ListaTratamientos()],
  [
    'tratamientosService.obtenerTratamientoPorId',
    () => tratamientosService.obtenerTratamientoPorId(1),
  ],
  [
    'tratamientosService.actualizarTratamiento',
    () => tratamientosService.actualizarTratamiento(1, {}),
  ],
  ['tratamientosService.crearTratamiento', () => tratamientosService.crearTratamiento({})],
  [
    'turnosFechaService.ListaTurnoFecha',
    () => turnosFechaService.ListaTurnoFecha(started, ended),
  ],
  ['turnosService.guardarTurno', () => turnosService.guardarTurno(turno)],
  ['turnosService.obtenerTurnosPorPacienteId', () => turnosService.obtenerTurnosPorPacienteId(1)],
  ['turnosService.actualizarTurno', () => turnosService.actualizarTurno(1, turno)],
  ['turnosService.obtenerTurnobyId', () => turnosService.obtenerTurnobyId(1)],
  ['turnosService.obtenerTurnosAfectados', () => turnosService.obtenerTurnosAfectados()],
  ['turnosService.actualizarConResolucion', () => turnosService.actualizarConResolucion(1)],
  [
    'turnosService.obtenerTurnosRangoFecha',
    () => turnosService.obtenerTurnosRangoFecha('2026-01-01', '2026-01-02'),
  ],
  ['usuarioAuditService.ObtenerUsuarioAudit', () => usuarioAuditService.ObtenerUsuarioAudit(1)],
  [
    'usuarioAuditService.ObtenerSesionesPorLote',
    () => usuarioAuditService.ObtenerSesionesPorLote([1]),
  ],
  ['usuariosService.ListaUsuarios', () => usuariosService.ListaUsuarios()],
  ['usuariosService.crearUsuario', () => usuariosService.crearUsuario({})],
  ['usuariosService.actualizarUsuario', () => usuariosService.actualizarUsuario(1, {})],
  ['usuariosService.buscarUsuario', () => usuariosService.buscarUsuario(1)],
];

describe('services error contract', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each(cases)('%s rejects a 404 with ApiError and status', async (_name, call) => {
    stubNotFound();

    const error = await call().catch((caught: unknown) => caught);

    expect(isApiError(error)).toBe(true);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
  });
});
