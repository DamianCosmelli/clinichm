/**
 * Cliente HTTP único de la aplicación. La sesión viaja en una cookie HttpOnly
 * emitida por la API, por eso toda petición incluye `credentials: 'include'` y
 * no se envía ningún header de autenticación manual.
 *
 * Un 401 dispara el evento `auth:unauthorized` para que el proveedor de sesión
 * limpie el estado en memoria y la UI vuelva al login.
 */
export const apiService = (input: RequestInfo, init: RequestInit = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...(init.headers || {}),
  };

  const request = fetch(input, {
    credentials: 'include',
    ...init,
    headers,
  });

  request
    .then((response) => {
      if (response.status === 401) {
        window.dispatchEvent(new Event('auth:unauthorized'));
      }
    })
    // El rechazo lo maneja quien llamó; aquí solo observamos el estado 401.
    .catch(() => undefined);

  return request;
};
