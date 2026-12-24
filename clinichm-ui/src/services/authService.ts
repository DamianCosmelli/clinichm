import { ENDPOINTS } from '../api/endpoints';
import { request } from '../api/apiService';

/** Datos de sesión que devuelve `POST /api/auth/login` y `GET /api/auth/me`. */
export interface SessionUser {
  id: number;
  userName: string;
  nombre: string;
  apellido: string;
  role: string;
  rolId: number;
  sucursalId: number;
  sucursal: string;
  permissions: string[];
}

/**
 * Autentica y devuelve el usuario de sesión. Las credenciales inválidas llegan como `ApiError`
 * con `status` 401, igual que cualquier otro fallo HTTP de la API.
 */
export const login = (userName: string, password: string): Promise<SessionUser> =>
  request<SessionUser>(ENDPOINTS.AUTH_LOGIN, {
    method: 'POST',
    body: { userName, password },
  });

/** Cierra la sesión en el servidor (revoca el stamp y borra la cookie). */
export const logout = (): Promise<void> =>
  request<void>(ENDPOINTS.AUTH_LOGOUT, {
    method: 'POST',
    parse: 'none',
  });

/** Recupera la sesión vigente desde la cookie; sin sesión la API responde 401 (`ApiError`). */
export const fetchCurrentUser = (): Promise<SessionUser> =>
  request<SessionUser>(ENDPOINTS.AUTH_ME);

/** Cambia la contraseña del usuario autenticado; un rechazo llega como `ApiError`. */
export const changePassword = (currentPassword: string, newPassword: string): Promise<void> =>
  request<void>(ENDPOINTS.AUTH_CHANGE_PASSWORD, {
    method: 'POST',
    body: { currentPassword, newPassword },
    parse: 'none',
  });
