/**
 * Cliente HTTP único de la aplicación. La sesión viaja en una cookie HttpOnly
 * emitida por la API, por eso toda petición incluye `credentials: 'include'` y
 * no se envía ningún header de autenticación manual.
 *
 * Un 401 dispara el evento `auth:unauthorized` para que el proveedor de sesión
 * limpie el estado en memoria y la UI vuelva al login. Cualquier respuesta que no
 * sea 2xx rechaza con `ApiError` y, salvo el 401 (que ya tiene su propio flujo),
 * publica una notificación para que el usuario vea qué pasó.
 */
import { ApiError } from './ApiError';
import { notifyError } from '../utils/notification';

/**
 * Extiende `RequestInit` con el opt-out de la notificación global: un llamador que trata un error
 * como parte del flujo normal (por ejemplo, "paciente no encontrado") lo maneja sin mostrar un toast.
 */
export interface ApiRequestInit extends RequestInit {
  skipErrorNotification?: boolean;
}

export const apiService = async (
  input: RequestInfo,
  init: ApiRequestInit = {},
): Promise<Response> => {
  const { skipErrorNotification = false, ...requestInit } = init;
  const headers = {
    'Content-Type': 'application/json',
    ...(requestInit.headers || {}),
  };

  const response = await fetch(input, {
    credentials: 'include',
    ...requestInit,
    headers,
  });

  if (response.status === 401) {
    window.dispatchEvent(new Event('auth:unauthorized'));
  }

  if (!response.ok) {
    const error = await ApiError.fromResponse(response);

    // La sesión vencida vuelve al login: no se muestra como error de la vista.
    if (response.status !== 401 && !skipErrorNotification) {
      notifyError(error.message);
    }

    throw error;
  }

  return response;
};
