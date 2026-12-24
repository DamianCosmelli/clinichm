import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useContext } from 'react';
import { AuthProvider } from './authProvider';
import { AuthContext } from './authContext';

const fetchCurrentUser = vi.fn();

vi.mock('../services/authService', () => ({
  fetchCurrentUser: () => fetchCurrentUser(),
  login: vi.fn(),
  logout: vi.fn(),
}));

const Consumer = () => {
  const { user } = useContext(AuthContext);
  return <div>{user ? `session:${user.name}:${user.sucursal}` : 'no session'}</div>;
};

const renderProvider = () =>
  render(
    <MemoryRouter>
      <AuthProvider>
        <Consumer />
      </AuthProvider>
    </MemoryRouter>,
  );

describe('AuthProvider', () => {
  it('renders with no session when the cookie is absent', async () => {
    fetchCurrentUser.mockResolvedValue(null);

    renderProvider();

    expect(await screen.findByText('no session')).toBeInTheDocument();
  });

  it('hydrates the user from the session endpoint', async () => {
    fetchCurrentUser.mockResolvedValue({
      id: 7,
      userName: 'ana',
      nombre: 'Ana',
      apellido: 'Pérez',
      role: 'Recepcion',
      rolId: 2,
      sucursalId: 1,
      sucursal: 'Flores',
      permissions: ['Reception.Manage'],
    });

    renderProvider();

    expect(await screen.findByText('session:ana:Flores')).toBeInTheDocument();
  });
});
