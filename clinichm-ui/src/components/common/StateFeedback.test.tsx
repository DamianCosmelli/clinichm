import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoadingState from './LoadingState';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';

describe('state feedback components', () => {
  it('LoadingState announces the message and optional description', () => {
    render(<LoadingState message="Cargando empleados..." description="Un momento." />);

    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-live', 'polite');
    expect(status).toHaveTextContent('Cargando empleados...');
    expect(status).toHaveTextContent('Un momento.');
    expect(status.querySelector('.animate-spin-slow')).not.toBeNull();
  });

  it('LoadingState falls back to a default message', () => {
    render(<LoadingState />);

    expect(screen.getByRole('status')).toHaveTextContent('Cargando...');
  });

  it('EmptyState shows the title, description and optional action', async () => {
    const onAction = vi.fn();
    render(
      <EmptyState
        title="Sin usuarios"
        description="No hay coincidencias."
        action={<button onClick={onAction}>Limpiar filtros</button>}
      />,
    );

    expect(screen.getByText('Sin usuarios')).toBeInTheDocument();
    expect(screen.getByText('No hay coincidencias.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('ErrorState exposes an alert and runs the retry handler', async () => {
    const onRetry = vi.fn();
    render(<ErrorState message="No se pudieron cargar los datos." onRetry={onRetry} />);

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudieron cargar los datos.');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('ErrorState omits the retry button when there is no handler', () => {
    render(<ErrorState />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
