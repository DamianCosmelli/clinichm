import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PrivateRoute } from './PrivateRoute';
import { AuthContext } from '../utils/authContext';

const renderAt = (path: string) =>
  render(
    <AuthContext.Provider
      value={{ user: null, login: async () => false, logout: async () => {}, isAuthorized: () => false }}
    >
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<div>login page</div>} />
          <Route element={<PrivateRoute allowedRoles={['Admin']} />}>
            <Route path="/privado" element={<div>private area</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );

describe('PrivateRoute', () => {
  it('redirects to login when there is no session', () => {
    renderAt('/privado');
    expect(screen.getByText('login page')).toBeInTheDocument();
    expect(screen.queryByText('private area')).not.toBeInTheDocument();
  });
});
