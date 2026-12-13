import { describe, expect, it } from 'vitest';
import { ApiError, isApiError } from './ApiError';

const response = (status: number, body: unknown, statusText = '') =>
  ({
    ok: status < 400,
    status,
    statusText,
    json: async () => body,
  }) as Response;

describe('ApiError', () => {
  it('reads the message and the validation details the backend sends', async () => {
    const error = await ApiError.fromResponse(
      response(400, { message: 'Solicitud incorrecta', details: 'El nombre es obligatorio.' }),
    );

    expect(error.status).toBe(400);
    expect(error.code).toBe('HTTP_400');
    expect(error.message).toBe('Solicitud incorrecta');
    expect(error.details).toBe('El nombre es obligatorio.');
  });

  it('accepts ProblemDetails and prefers an explicit code', async () => {
    const error = await ApiError.fromResponse(
      response(422, { title: 'Datos inválidos', code: 'VALIDATION', detail: 'detalle' }),
    );

    expect(error.code).toBe('VALIDATION');
    expect(error.message).toBe('Datos inválidos');
  });

  it('falls back to the status text when the body is not readable', async () => {
    const error = await ApiError.fromResponse(response(503, undefined, 'Service Unavailable'));

    expect(error.message).toBe('Service Unavailable');
    expect(error.code).toBe('HTTP_503');
  });

  it('falls back to a generic message when neither the body nor the status text helps', async () => {
    const error = await ApiError.fromResponse(response(500, {}));

    expect(error.message).toBe('Error 500');
  });

  it('discriminates itself from a plain error', () => {
    const error = new ApiError(404, 'HTTP_404', 'Recurso no encontrado');

    expect(isApiError(error)).toBe(true);
    expect(isApiError(new Error('boom'))).toBe(false);
    expect(error).toBeInstanceOf(Error);
  });
});
