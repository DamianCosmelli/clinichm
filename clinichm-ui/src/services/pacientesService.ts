import { ENDPOINTS } from '../api/endpoints';
import { Paciente } from '../models/Paciente';
import { request } from '../api/apiService';
import { ApiError } from '../api/ApiError';

export const crearPacienteNuevoTurno = (pacienteData: Paciente): Promise<Paciente> => {
  const pacienteCompleto: Paciente = {
    nombre: pacienteData.nombre || '',
    apellido: pacienteData.apellido || '',
    celular: pacienteData.celular || '',
    email: pacienteData.email || '',
    direccion: pacienteData.direccion || '',
    codigoPostal: pacienteData.codigoPostal || '',
    medioPublicidad: pacienteData.medioPublicidad || '',
    dni: pacienteData.dni || '',
    fechaNac: pacienteData.fechaNac || null, // Asegurarse de incluir la fecha de nacimiento
    soloConsulto: pacienteData.soloConsulto || false, // Asegurar que se envíe el valor booleano
  };

  return request<Paciente>(ENDPOINTS.PACIENTES, {
    method: 'POST',
    body: pacienteCompleto,
  });
};

export const buscarPacientePorDNI = async (dni: string): Promise<Paciente | null> => {
  try {
    return await request<Paciente>(ENDPOINTS.PACIENTES_BUSCAR_POR_DNI, {
      method: 'POST',
      body: { DNI: dni },
      // "No existe ese DNI" es parte del flujo de búsqueda, no un error que deba notificarse.
      skipErrorNotification: true,
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }

    throw error;
  }
};

export const actualizarPaciente = (id: number, pacienteData: Paciente): Promise<Paciente> =>
  request<Paciente>(`${ENDPOINTS.PACIENTES}/${id}`, {
    method: 'PUT',
    body: pacienteData,
  });

export interface PagedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PacienteEstadisticas {
  total: number;
  porEdad: Array<{ rango: string; cantidad: number }>;
  porMedioPublicidad: Array<{ medio: string; cantidad: number }>;
}

export interface PacientesQuery {
  page?: number;
  pageSize?: number;
  search?: string;
}

/**
 * Una página del listado. El servidor decide el techo real, así que `pageSize` puede volver
 * menor que el pedido. La búsqueda viaja con la página: si se filtrara en el cliente, solo
 * encontraría coincidencias dentro de la página que se está viendo.
 */
export const obtenerPacientes = async (
  query: PacientesQuery = {},
): Promise<PagedResult<Paciente>> => {
  const data = await request<PagedResult<Paciente>>(ENDPOINTS.PACIENTES, {
    query: {
      page: query.page,
      pageSize: query.pageSize,
      search: query.search,
    },
  });

  if (!data || !Array.isArray(data.items)) {
    throw new Error('El formato de los datos recibidos no es válido.');
  }

  return data;
};

/**
 * Totales del reporte de captación. Reemplaza la descarga de todos los pacientes para agrupar
 * en el navegador, que era el motivo por el que el listado no podía paginarse.
 */
export const obtenerEstadisticasPacientes = async (): Promise<PacienteEstadisticas> => {
  const data = await request<PacienteEstadisticas>(ENDPOINTS.PACIENTES_ESTADISTICAS);

  if (!data || !Array.isArray(data.porEdad) || !Array.isArray(data.porMedioPublicidad)) {
    throw new Error('El formato de las estadísticas recibidas no es válido.');
  }

  return data;
};

export const obtenerPacientebyId = (id: number): Promise<Paciente> =>
  request<Paciente>(`${ENDPOINTS.PACIENTES}/${id}`);

export const obtenerPacientesSoloConsulto = (): Promise<Paciente[]> =>
  request<Paciente[]>(ENDPOINTS.PACIENTES_SOLO_CONSULTO);

export const obtenerPacientesSinVisitaEnUltimosMeses = (meses: number): Promise<Paciente[]> =>
  request<Paciente[]>(`${ENDPOINTS.PACIENTES_SIN_VISITA_EN_ULTIMOS_MESES}/${meses}`);
