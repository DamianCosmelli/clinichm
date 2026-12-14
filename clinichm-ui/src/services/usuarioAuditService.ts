import { logError } from '../utils/logger';
import { ENDPOINTS } from '../api/endpoints';
import { UsuarioAudit } from '../models/UsuarioAudit';
import { apiService } from '../api/apiService';

/** Traduce una fila del API (camelCase) al modelo de la UI. */
const mapAuditoria = (audit: UsuarioAudit): UsuarioAudit => ({
  id: audit.id,
  usuarioId: audit.usuarioId,
  loginTime: audit.loginTime,
  logoutTime: audit.logoutTime,
  ip: audit.ip,
  navegador: audit.navegador,
  sesion: audit.sesion,
});

/**
 * Historial completo de un usuario (hasta cinco sesiones), usado por su perfil.
 */
export const ObtenerUsuarioAudit = async (usuarioId: number): Promise<UsuarioAudit[]> => {
  try {
    const response = await apiService(`${ENDPOINTS.USUARIO_AUDIT}/${usuarioId}`, {
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Error al obtener la auditoría del usuario');
    }

    const data = await response.json();

    return data.map(mapAuditoria);
  } catch (error) {
    logError('Error al obtener la auditoría del usuario:', error);
    throw error;
  }
};

/**
 * Última sesión de cada usuario indicado, en una sola petición.
 *
 * Reemplaza la serie de peticiones por usuario de la pantalla de Usuarios: el número de
 * round-trips deja de crecer con la plantilla.
 */
export const ObtenerSesionesPorLote = async (usuarioIds: number[]): Promise<UsuarioAudit[]> => {
  if (usuarioIds.length === 0) {
    return [];
  }

  const query = usuarioIds.map((usuarioId) => `userIds=${usuarioId}`).join('&');
  const response = await apiService(`${ENDPOINTS.USUARIO_AUDIT}/sessions?${query}`, {
    headers: {
      Accept: 'application/json',
    },
  });

  const data = await response.json();

  return data.map(mapAuditoria);
};
