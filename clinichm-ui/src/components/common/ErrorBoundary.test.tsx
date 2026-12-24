import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ErrorBoundary } from './ErrorBoundary';
import { NOTIFICATION_EVENT } from '../../utils/notification';

let shouldThrow = true;

const Flaky = () => {
  if (shouldThrow) {
    throw new Error('boom');
  }

  return <div>contenido recuperado</div>;
};

describe('ErrorBoundary', () => {
  afterEach(() => {
    shouldThrow = true;
    vi.restoreAllMocks();
  });

  it('renders the recovery screen instead of a blank page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const notifyListener = vi.fn();
    window.addEventListener(NOTIFICATION_EVENT, notifyListener);

    render(
      <ErrorBoundary>
        <Flaky />
      </ErrorBoundary>,
    );

    window.removeEventListener(NOTIFICATION_EVENT, notifyListener);

    expect(screen.getByRole('alert')).toHaveTextContent('Algo salió mal');
    expect(screen.getByText('Ocurrió un error inesperado.')).toBeInTheDocument();
    expect(notifyListener).toHaveBeenCalledTimes(1);
    expect((notifyListener.mock.calls[0][0] as CustomEvent).detail.kind).toBe('error');
  });

  it('retries the subtree when the user asks for it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary>
        <Flaky />
      </ErrorBoundary>,
    );

    shouldThrow = false;
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(screen.getByText('contenido recuperado')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('uses the module fallback when one is provided', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <ErrorBoundary fallback={<div>fallback del módulo</div>}>
        <Flaky />
      </ErrorBoundary>,
    );

    expect(screen.getByText('fallback del módulo')).toBeInTheDocument();
  });
});
