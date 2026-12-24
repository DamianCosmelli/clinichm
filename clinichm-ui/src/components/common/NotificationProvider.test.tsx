import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NotificationProvider } from './NotificationProvider';
import { notify, notifyError } from '../../utils/notification';

const renderProvider = () =>
  render(
    <NotificationProvider>
      <span>aplicación</span>
    </NotificationProvider>,
  );

describe('NotificationProvider', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the notifications published by the data layer', () => {
    renderProvider();

    act(() => {
      notifyError('No se pudo cargar la lista de pacientes.');
    });

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo cargar la lista de pacientes.');
    expect(screen.getByText('aplicación')).toBeInTheDocument();
  });

  it('dismisses a notification when the user closes it', async () => {
    renderProvider();

    act(() => {
      notify('success', 'Paciente guardado.');
    });

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar notificación' }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('dismisses a notification on its own after the timeout', () => {
    vi.useFakeTimers();
    renderProvider();

    act(() => {
      notifyError('Error transitorio.');
    });
    expect(screen.getByRole('alert')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(6000);
    });

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
