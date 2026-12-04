import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from './authProvider';

vi.mock('../services/usuariosService', () => ({
  buscarUsuario: vi.fn(),
  logoutUsuario: vi.fn(),
}));

describe('AuthProvider', () => {
  it('renders its children when there is no stored token', async () => {
    window.localStorage.clear();

    render(
      <MemoryRouter>
        <AuthProvider>
          <div>app content</div>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText('app content')).toBeInTheDocument();
  });
});
