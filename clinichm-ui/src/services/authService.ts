import { ENDPOINTS } from '../api/endpoints';
import { apiService } from '../api/apiService';
import { isApiError } from '../api/ApiError';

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
 * Autentica y devuelve el usuario de sesión, o `null` si las credenciales fallan.
 *
 * `apiService` rechaza con `ApiError` ante cualquier respuesta no 2xx; el login necesita
 * distinguir "credenciales inválidas" (contrato `null`) de un fallo real, así que solo el
 * rechazo de la API se traduce a `null` y el resto se propaga.
 */
export const login = async (
  userName: string,
  password: string,
): Promise<SessionUser | null> => {
  try {
    const response = await apiService(ENDPOINTS.AUTH_LOGIN, {
      method: 'POST',
      body: JSON.stringify({ userName, password }),
    });

    return await response.json();
  } catch (error) {
    if (isApiError(error)) {
      return null;
    }

    throw error;
  }
};

/** Cierra la sesión en el servidor (revoca el stamp y borra la cookie). */
export const logout = async (): Promise<void> => {
  await apiService(ENDPOINTS.AUTH_LOGOUT, { method: 'POST' });
};

/** Recupera la sesión vigente desde la cookie; `null` cuando no hay sesión. */
export const fetchCurrentUser = async (): Promise<SessionUser | null> => {
  try {
    const response = await apiService(ENDPOINTS.AUTH_ME);

    return await response.json();
  } catch (error) {
    if (isApiError(error)) {
      return null;
    }

    throw error;
  }
};

/** Cambia la contraseña del usuario autenticado. */
export const changePassword = async (
  currentPassword: string,
  newPassword: string,
): Promise<boolean> => {
  try {
    await apiService(ENDPOINTS.AUTH_CHANGE_PASSWORD, {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });

    return true;
  } catch (error) {
    if (isApiError(error)) {
      return false;
    }

    throw error;
  }
};
