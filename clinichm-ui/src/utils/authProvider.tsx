import React, { useCallback, useEffect, useState } from "react";
import { AuthContext, User } from "./authContext";
import { ROLES, RoleValues } from "./roles";
import {
  fetchCurrentUser,
  login as loginRequest,
  logout as logoutRequest,
  SessionUser,
} from "../services/authService";
import { useNavigate } from 'react-router-dom';
import { isApiError } from '../api/ApiError';

const toUser = (session: SessionUser): User => ({
  name: session.userName,
  role: session.role as RoleValues,
  sucursal: session.sucursal,
  usuarioId: String(session.id),
  usuarioData: {
    id: session.id,
    userName: session.userName,
    nombre: session.nombre,
    apellido: session.apellido,
    rolId: session.rolId,
    celular: '',
    sucursalID: session.sucursalId,
  },
  permissions: session.permissions ?? [],
});

const homeFor = (role: RoleValues): string => {
  switch (role) {
    case ROLES.ADMIN:
      return '/ajustes';
    case ROLES.TURNOS:
      return '/turnos';
    case ROLES.CAJA:
      return '/caja';
    case ROLES.RECEPCION:
      return '/recepcion';
    case ROLES.STOCK:
      return '/stock';
    default:
      return '/';
  }
};

/**
 * La sesión vive en una cookie HttpOnly: al montar se pregunta a la API quién
 * es el usuario (`GET /api/auth/me`) en lugar de leer un token del navegador.
 */
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    fetchCurrentUser()
      .then((session) => {
        if (active && session) {
          setUser(toUser(session));
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Cualquier petición rechazada con 401 limpia la sesión en memoria.
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('auth:unauthorized', onUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (userName: string, password: string) => {
    try {
      const session = await loginRequest(userName, password);
      const parsedUser = toUser(session);
      setUser(parsedUser);
      navigate(homeFor(parsedUser.role));
      return true;
    } catch (error) {
      // Solo las credenciales inválidas se traducen a "no autenticado"; el resto (429, 500)
      // lo notifica el cliente HTTP y se propaga para que la vista decida.
      if (isApiError(error) && error.status === 401) {
        return false;
      }

      throw error;
    }
  }, [navigate]);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch {
      // Si el servidor no responde, igual se limpia el estado local.
    }
    setUser(null);
    navigate('/');
  }, [navigate]);

  const isAuthorized = useCallback(
    (allowedRoles: RoleValues[]) => (user ? allowedRoles.includes(user.role) : false),
    [user],
  );

  if (loading) return null;

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthorized }}>
      {children}
    </AuthContext.Provider>
  );
};
