import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useContext } from 'react';
import { AuthProvider } from './authProvider';
import { AuthContext, AuthContextProps } from './authContext';
import { ApiError } from '../api/ApiError';

const fetchCurrentUser = vi.fn();
const loginRequest = vi.fn();

vi.mock('../services/authService', () => ({
  fetchCurrentUser: () => fetchCurrentUser(),
  login: (userName: string, password: string) => loginRequest(userName, password),
  logout: vi.fn(),
}));

let contextLogin: AuthContextProps['login'];

const Consumer = () => {
  const { user, login } = useContext(AuthContext);
  contextLogin = login;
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
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders with no session when the cookie is absent', async () => {
    fetchCurrentUser.mockRejectedValue(new ApiError(401, 'HTTP_401', 'Unauthorized'));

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

  it('reports invalid credentials as false instead of throwing', async () => {
    fetchCurrentUser.mockRejectedValue(new ApiError(401, 'HTTP_401', 'Unauthorized'));
    loginRequest.mockRejectedValue(new ApiError(401, 'HTTP_401', 'Credenciales inválidas'));

    renderProvider();
    await screen.findByText('no session');

    await expect(contextLogin('ana', 'wrong')).resolves.toBe(false);
  });

  it('propagates non-auth login failures so the HTTP client can notify them', async () => {
    fetchCurrentUser.mockRejectedValue(new ApiError(401, 'HTTP_401', 'Unauthorized'));
    loginRequest.mockRejectedValue(new ApiError(429, 'HTTP_429', 'Demasiados intentos'));

    renderProvider();
    await screen.findByText('no session');

    await expect(contextLogin('ana', 'wrong')).rejects.toMatchObject({ status: 429 });
  });
});
