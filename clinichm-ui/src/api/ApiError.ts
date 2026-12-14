/**
 * Error normalizado de la capa HTTP.
 *
 * `apiService` rechaza con un `ApiError` cuando la API responde con un estado que no es 2xx, para
 * que la vista pueda decidir cómo mostrarlo (toast, pantalla de recuperación, reintento) sin
 * inspeccionar el `Response` ni parsear el cuerpo otra vez.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: string;

  constructor(status: number, code: string, message: string, details?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /**
   * Construye el error desde la respuesta. El backend devuelve `{ message, details }` en los
   * filtros de 400/404 y en el 401 de login, `{ message }` en 429 y `{ code, message, traceId }` en
   * el 500 del middleware de excepciones; `[ApiController]` puede devolver ProblemDetails
   * (`title`/`detail`), así que se aceptan ambos formatos y cualquier cuerpo ilegible cae al
   * `statusText`.
   */
  static async fromResponse(response: Response): Promise<ApiError> {
    const body = await ApiError.readJson(response);
    const code = typeof body?.code === 'string' && body.code ? body.code : `HTTP_${response.status}`;
    const message =
      ApiError.firstString(body?.message, body?.title, body?.detail) ||
      response.statusText ||
      `Error ${response.status}`;
    const details = ApiError.firstString(body?.details);

    return new ApiError(response.status, code, message, details);
  }

  private static async readJson(response: Response): Promise<Record<string, unknown> | undefined> {
    if (typeof response.json !== 'function') {
      return undefined;
    }

    try {
      const body = await response.json();
      return body && typeof body === 'object' ? (body as Record<string, unknown>) : undefined;
    } catch {
      return undefined;
    }
  }

  private static firstString(...values: unknown[]): string | undefined {
    for (const value of values) {
      if (typeof value === 'string' && value.trim() !== '') {
        return value;
      }
    }

    return undefined;
  }
}

/** Discrimina un `ApiError` de cualquier otro error en un `catch`. */
export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;
