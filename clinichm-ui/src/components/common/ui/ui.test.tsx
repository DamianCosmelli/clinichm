import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Card, Checkbox, Tooltip, Typography } from './index';

describe('ui', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the card container and the typography variants used by the lists', () => {
    render(
      <Card className="h-full">
        <Typography variant="small" color="blue-gray">
          Movimiento
        </Typography>
      </Card>,
    );

    const text = screen.getByText('Movimiento');
    expect(text).toHaveClass('text-sm');
    expect(text).toHaveClass('text-slate-600');
    expect(text.parentElement).toHaveClass('rounded-lg');
  });

  it('describes the trigger with a tooltip that becomes reachable on focus', () => {
    render(
      <Tooltip content="El monto representa el total en efectivo disponible.">
        <img src="info.svg" alt="Info" />
      </Tooltip>,
    );

    const trigger = screen.getByAltText('Info').parentElement as HTMLElement;
    const tooltip = screen.getByRole('tooltip');

    expect(trigger).toHaveAttribute('aria-describedby', tooltip.id);
    expect(tooltip).toHaveTextContent('El monto representa el total en efectivo disponible.');

    trigger.focus();
    expect(trigger).toHaveFocus();
  });

  it('forwards the label, the state and the change handler of the checkbox', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<Checkbox label="Asistio" checked={false} onChange={onChange} />);

    const checkbox = screen.getByLabelText('Asistio');
    expect(checkbox).not.toBeChecked();

    await userEvent.click(checkbox);
    expect(onChange).toHaveBeenCalledTimes(1);

    rerender(<Checkbox label="Asistio" checked onChange={onChange} />);
    expect(screen.getByLabelText('Asistio')).toBeChecked();
  });

  it('disables the checkbox without dropping the label', () => {
    render(<Checkbox label="Asistio" checked disabled />);

    expect(screen.getByLabelText('Asistio')).toBeDisabled();
  });
});
