import { ENDPOINTS } from '../api/endpoints';
import { UsuarioAudit } from '../models/UsuarioAudit';
import { request } from '../api/apiService';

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
  const data = await request<UsuarioAudit[]>(`${ENDPOINTS.USUARIO_AUDIT}/${usuarioId}`);
  return data.map(mapAuditoria);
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

  const data = await request<UsuarioAudit[]>(`${ENDPOINTS.USUARIO_AUDIT}/sessions`, {
    query: { userIds: usuarioIds },
  });

  return data.map(mapAuditoria);
};
