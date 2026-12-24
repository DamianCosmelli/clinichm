/**
 * Cliente HTTP único de la aplicación. La sesión viaja en una cookie HttpOnly
 * emitida por la API, por eso toda petición incluye `credentials: 'include'` y
 * no se envía ningún header de autenticación manual.
 *
 * `apiService` es la capa de transporte: cualquier respuesta que no sea 2xx
 * rechaza con `ApiError`, un 401 dispara `auth:unauthorized` para que el
 * proveedor de sesión limpie el estado en memoria y un 403 notifica el motivo
 * sin cerrar la sesión. `request<T>` agrega sobre esa base el serializado del
 * body, el query string, el parseo de la respuesta y el reenvío de `AbortSignal`,
 * de modo que los servicios sean declaraciones de endpoints.
 */
import { ApiError } from './ApiError';
import { logError } from '../utils/logger';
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
  const headers = new Headers(requestInit.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (requestInit.body != null && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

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
    logError(`${requestInit.method ?? 'GET'} ${String(input)} → ${response.status}`, error);

    // La sesión vencida vuelve al login: no se muestra como error de la vista. Un 403 mantiene
    // la sesión y se explica con el mensaje del servidor.
    if (response.status === 403) {
      if (!skipErrorNotification) {
        notifyError(error.message);
      }
    } else if (response.status !== 401 && !skipErrorNotification) {
      notifyError(error.message);
    }

    throw error;
  }

  return response;
};

export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ReadonlyArray<string | number>;

export type QueryParams = Record<string, QueryValue>;

export type ResponseParse = 'json' | 'blob' | 'none';

export interface RequestOptions extends Omit<ApiRequestInit, 'method' | 'body' | 'headers'> {
  method?: string;
  /** Se serializa como JSON salvo que sea `undefined`. */
  body?: unknown;
  headers?: Record<string, string>;
  /** Forma de leer la respuesta; por defecto JSON. */
  parse?: ResponseParse;
  /** Parámetros de query; los `undefined`/`null` se omiten y los arrays se repiten. */
  query?: QueryParams;
}

const buildQueryString = (query?: QueryParams): string => {
  if (!query) {
    return '';
  }

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      value.forEach((item) => params.append(key, String(item)));
    } else {
      params.set(key, String(value));
    }
  }

  const queryString = params.toString();
  return queryString ? `?${queryString}` : '';
};

/**
 * Ejecuta una petición a la API y devuelve la respuesta parseada. Los errores HTTP se
 * propagan como `ApiError` con su `status`; el cancelado viaja con `signal`.
 */
export const request = async <T>(path: string, options: RequestOptions = {}): Promise<T> => {
  const { method = 'GET', body, headers, parse = 'json', query, ...init } = options;

  const response = await apiService(`${path}${buildQueryString(query)}`, {
    ...init,
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (parse === 'none' || response.status === 204 || response.status === 205) {
    return undefined as T;
  }

  if (parse === 'blob') {
    return (await response.blob()) as T;
  }

  return (await response.json()) as T;
};
