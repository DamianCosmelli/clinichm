import { ENDPOINTS } from '../api/endpoints';
import { apiService } from '../api/apiService';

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

/** Autentica y devuelve el usuario de sesión, o `null` si las credenciales fallan. */
export const login = async (
  userName: string,
  password: string,
): Promise<SessionUser | null> => {
  const response = await apiService(ENDPOINTS.AUTH_LOGIN, {
    method: 'POST',
    body: JSON.stringify({ userName, password }),
  });

  if (!response.ok) {
    return null;
  }

  return response.json();
};

/** Cierra la sesión en el servidor (revoca el stamp y borra la cookie). */
export const logout = async (): Promise<void> => {
  await apiService(ENDPOINTS.AUTH_LOGOUT, { method: 'POST' });
};

/** Recupera la sesión vigente desde la cookie; `null` cuando no hay sesión. */
export const fetchCurrentUser = async (): Promise<SessionUser | null> => {
  const response = await apiService(ENDPOINTS.AUTH_ME);

  if (!response.ok) {
    return null;
  }

  return response.json();
};

/** Cambia la contraseña del usuario autenticado. */
export const changePassword = async (
  currentPassword: string,
  newPassword: string,
): Promise<boolean> => {
  const response = await apiService(ENDPOINTS.AUTH_CHANGE_PASSWORD, {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });

  return response.ok;
};
