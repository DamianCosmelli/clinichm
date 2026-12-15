import { logError } from '../utils/logger';
import { ENDPOINTS } from '../api/endpoints';
import { Paciente } from '../models/Paciente';
import { apiService } from '../api/apiService';
import { ApiError } from '../api/ApiError';

export const crearPacienteNuevoTurno = async (pacienteData: Paciente) => {
  try {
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

    const response = await apiService(ENDPOINTS.PACIENTES, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(pacienteCompleto),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error al crear un nuevo paciente: ${errorText}`);
    }

    const data: Paciente = await response.json();
    return data;
  } catch (error) {
    logError('Error al crear paciente:', error);
    throw error;
  }
};

export const buscarPacientePorDNI = async (dni: string): Promise<Paciente | null> => {
  try {
    const response = await apiService(ENDPOINTS.PACIENTES_BUSCAR_POR_DNI, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ DNI: dni }),
      // "No existe ese DNI" es parte del flujo de búsqueda, no un error que deba notificarse.
      skipErrorNotification: true,
    });

    const data: Paciente = await response.json();
    return data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null;
    }

    throw error;
  }
};

export const actualizarPaciente = async (id: number, pacienteData: Paciente) => {
  try {
    const response = await apiService(`${ENDPOINTS.PACIENTES}/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(pacienteData),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error al actualizar el paciente: ${errorText}`);
    }

    const data: Paciente = await response.json();
    return data;
  } catch (error) {
    logError('Error al actualizar paciente:', error);
    throw error;
  }
};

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
export const obtenerPacientes = async (query: PacientesQuery = {}): Promise<PagedResult<Paciente>> => {
  try {
    const params = new URLSearchParams();
    if (query.page !== undefined) params.set('page', String(query.page));
    if (query.pageSize !== undefined) params.set('pageSize', String(query.pageSize));
    if (query.search) params.set('search', query.search);

    const suffix = params.toString() ? `?${params.toString()}` : '';
    const response = await apiService(`${ENDPOINTS.PACIENTES}${suffix}`);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error al obtener pacientes: ${errorText}`);
    }

    const data: PagedResult<Paciente> = await response.json();

    if (!data || !Array.isArray(data.items)) {
      throw new Error('El formato de los datos recibidos no es válido.');
    }

    return data;
  } catch (error) {
    logError('Error al obtener pacientes:', error);
    throw error;
  }
};

/**
 * Totales del reporte de captación. Reemplaza la descarga de todos los pacientes para agrupar
 * en el navegador, que era el motivo por el que el listado no podía paginarse.
 */
export const obtenerEstadisticasPacientes = async (): Promise<PacienteEstadisticas> => {
  try {
    const response = await apiService(ENDPOINTS.PACIENTES_ESTADISTICAS);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error al obtener las estadísticas de pacientes: ${errorText}`);
    }

    const data: PacienteEstadisticas = await response.json();

    if (!data || !Array.isArray(data.porEdad) || !Array.isArray(data.porMedioPublicidad)) {
      throw new Error('El formato de las estadísticas recibidas no es válido.');
    }

    return data;
  } catch (error) {
    logError('Error al obtener las estadísticas de pacientes:', error);
    throw error;
  }
};

export const obtenerPacientebyId = async (id: number) => {
  try {
    const response = await apiService(`${ENDPOINTS.PACIENTES}/${id}`, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error al obtener el paciente: ${errorText}`);
    }

    const data: Paciente = await response.json();
    return data;
  } catch (error) {
    logError('Error al obtener paciente:', error);
    throw error;
  }
};

export const obtenerPacientesSoloConsulto = async (): Promise<Paciente[]> => {
  try {
    const response = await apiService(ENDPOINTS.PACIENTES_SOLO_CONSULTO, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error al obtener pacientes solo consulto: ${errorText}`);
    }

    const data: Paciente[] = await response.json();
    return data;
  } catch (error) {
    logError('Error al obtener pacientes solo consulto:', error);
    throw error;
  }
};

export const obtenerPacientesSinVisitaEnUltimosMeses = async (meses: number): Promise<Paciente[]> => {
  try {
    const response = await apiService(`${ENDPOINTS.PACIENTES_SIN_VISITA_EN_ULTIMOS_MESES}/${meses}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error al obtener pacientes sin visita en los últimos meses: ${errorText}`);
    }

    const data: Paciente[] = await response.json();
    return data;
  } catch (error) {
    logError('Error al obtener pacientes sin visita en los últimos meses:', error);
    throw error;
  }
};


