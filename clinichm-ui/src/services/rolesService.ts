import { ENDPOINTS } from '../api/endpoints';
import { Rol } from '../models/Rol';
import { request } from '../api/apiService';

export const ListaRoles = async (): Promise<Rol[]> => {
  const data = await request<Rol[]>(ENDPOINTS.ROL);
  return data.map((rol) => ({
    id: rol.id,
    nombre: rol.nombre,
    descripcion: rol.descripcion,
  }));
};
