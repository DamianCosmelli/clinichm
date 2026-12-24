import { createContext } from "react";
import { RoleValues } from "./roles";
import { Usuario } from "../models/Usuario";

export interface User {
  name: string;
  role: RoleValues;
  sucursal: string;
  usuarioId: string;
  usuarioData: Usuario;
  /** Políticas que el servidor reconoce para el rol de la sesión. */
  permissions: string[];
}

export interface AuthContextProps {
  user: User | null;
  login: (userName: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  isAuthorized: (allowedRoles: RoleValues[]) => boolean;
}

export const AuthContext = createContext<AuthContextProps>({
  user: null,
  login: async () => false,
  logout: async () => {},
  isAuthorized: () => false
});
