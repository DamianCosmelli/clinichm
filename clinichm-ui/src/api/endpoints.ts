import config from './config';

// Resolve every endpoint against the current origin. The production base is "/",
// and `new URL('api/Medicos', '/')` throws TypeError: Invalid URL, so the base
// is resolved to an absolute URL first.
const resolvedBase = new URL(config.apiBaseUrl, window.location.origin);
const endpoint = (path: string) => new URL(path, resolvedBase).toString();

export const ENDPOINTS = {
    //Rutas de la API
    MEDICOS: endpoint('api/Medicos'),
    PACIENTES: endpoint('api/Pacientes'),
    PACIENTES_ESTADISTICAS: endpoint('api/Pacientes/estadisticas'),
    EMPLEADOS: endpoint('api/Empleado'),
    SUCURSALES: endpoint('api/Sucursales'),
    TURNOS: endpoint('api/Turnos'),
    TRATAMIENTOS: endpoint('api/Tratamientos'),
    USUARIOS: endpoint('api/Usuario'),
    AUTH_LOGIN: endpoint('api/auth/login'),
    AUTH_LOGOUT: endpoint('api/auth/logout'),
    AUTH_ME: endpoint('api/auth/me'),
    AUTH_CHANGE_PASSWORD: endpoint('api/auth/change-password'),
    MOVIMIENTOS_CAJA: endpoint('api/MovimientoCaja'),
    MEDIOS_DE_PAGO: endpoint('api/MedioDePago'),
    CIERRES_CAJA: endpoint('api/CierreCaja'),
    MOVIMIENTO_CAJA: endpoint('api/MovimientoCaja'),
    PRODUCTOS: endpoint('api/Producto'),
    ESTADO_TURNOS: endpoint('api/EstadosTurnos'),
    AGENDA_MEDICA: endpoint('api/AgendaMedica'),
    IMPORT_DATA: endpoint('api/ImportData'),
    MEDICO_TRATAMIENTO: endpoint('api/MedicoTratamiento'),
    PAGO_COMISIONES: endpoint('api/PagoDeComisiones'),
    RECEPCION_PACIENTES: endpoint('api/RecepcionPacientes'),
    ROL: endpoint('api/Rol'),
    ROLE_COMISION: endpoint('api/RoleComision'),
    USUARIO_AUDIT: endpoint('api/UsuarioAudit'),
    STOCK: endpoint('api/Stock'),
    //Rutas especiales
    PACIENTES_BUSCAR_POR_DNI: endpoint('api/Pacientes/buscar-por-dni'),
    TURNOS_FECHA: endpoint('api/Turnos/rango-fecha'),
    AGENDA_FECHA: endpoint('api/AgendaMedica/rango-fecha'),
    CATEGORIAS_PROD: endpoint('api/CategoriaProd'),
    PACIENTES_SOLO_CONSULTO: endpoint('api/Pacientes/solo-consulto'),
    PACIENTES_SIN_VISITA_EN_ULTIMOS_MESES: endpoint('api/Pacientes/sin-visita-en-ultimos-meses'),
    TURNOS_AFECTADOS: endpoint('api/Turnos/turnos-afectados'),

};
