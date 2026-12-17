import { ENDPOINTS } from '../api/endpoints';
import { Role } from '../models/Role';
import { request } from '../api/apiService';

export const ListaRolesComision = async (): Promise<Role[]> => {
  const data = await request<Role[]>(ENDPOINTS.ROLE_COMISION);
  return data.map((role) => ({
    id: role.id,
    role: role.role,
  }));
};
