import { afterEach, describe, expect, it, vi } from 'vitest';
import { logError, logInfo, logWarn } from './logger';

describe('logger', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('forwards the diagnostic to the console while developing', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

    const failure = new Error('boom');
    logError('No se pudo guardar el turno.', failure);
    logWarn('Respuesta inesperada.');
    logInfo('Datos cargados.');

    expect(errorSpy).toHaveBeenCalledWith('No se pudo guardar el turno.', failure);
    expect(warnSpy).toHaveBeenCalledWith('Respuesta inesperada.');
    expect(infoSpy).toHaveBeenCalledWith('Datos cargados.');
  });

  it('exposes no other console entry point', async () => {
    // El resto del código importa solo estas tres funciones: si el módulo creciera con otra
    // salida, la regla `no-console` no lo cubriría y el bundle volvería a filtrar diagnóstico.
    const module = await import('./logger');

    expect(Object.keys(module).sort()).toEqual(['logError', 'logInfo', 'logWarn']);
  });
});
