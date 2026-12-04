import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import LoginForm from './LoginForm';

vi.mock('../../services/usuariosService', () => ({
  loginUsuario: vi.fn(),
}));

describe('LoginForm password input', () => {
  it('does not truncate or filter the password', async () => {
    render(<LoginForm />);

    const input = screen.getByPlaceholderText(/Ingresar contrase/i) as HTMLInputElement;
    expect(input.maxLength).toBe(-1);

    const value = 'Ab-cd_ef1234';
    await userEvent.type(input, value);

    expect(input.value).toBe(value);
  });

  it('shows the server password rule', () => {
    render(<LoginForm />);

    expect(screen.getByText(/entre 12 y 128 caracteres/i)).toBeInTheDocument();
  });
});
