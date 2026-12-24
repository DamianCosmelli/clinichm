/**
 * Único punto de salida de diagnóstico del frontend.
 *
 * La regla `no-console` de ESLint prohíbe llamar a `console.*` desde cualquier otro archivo: si cada
 * servicio registrara por su cuenta, el mensaje viajaría al bundle de producción. Vite reemplaza
 * `import.meta.env.DEV` por `false` al compilar, así que esbuild elimina estas ramas y el bundle no
 * contiene ninguna llamada a `console`.
 *
 * Los errores que el usuario debe ver no pasan por acá: `apiService` los convierte en `ApiError` y
 * publica la notificación; esto es solo diagnóstico para desarrollo.
 *
 * `eslint.config.js` apaga `no-console` únicamente para este archivo.
 */
const isDevelopment = import.meta.env.DEV;

export const logError = (message: string, ...rest: unknown[]) => {
  if (isDevelopment) {
    console.error(message, ...rest);
  }
};

export const logWarn = (message: string, ...rest: unknown[]) => {
  if (isDevelopment) {
    console.warn(message, ...rest);
  }
};

export const logInfo = (message: string, ...rest: unknown[]) => {
  if (isDevelopment) {
    console.info(message, ...rest);
  }
};
