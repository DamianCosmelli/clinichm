import { ENDPOINTS } from '../api/endpoints';
import { Usuario } from '../models/Usuario';
import { request } from '../api/apiService';

export const ListaUsuarios = async (): Promise<Usuario[]> => {
  const usuarios = await request<Usuario[]>(ENDPOINTS.USUARIOS);
  return usuarios.map((usuario) => ({
    id: usuario.id,
    userName: usuario.userName,
    nombre: usuario.nombre,
    apellido: usuario.apellido,
    rolId: usuario.rolId,
    celular: usuario.celular,
    sucursalID: usuario.sucursalID, // Asegurarse de mapear sucursalID correctamente
  }));
};

export const crearUsuario = (usuario: Partial<Usuario>): Promise<void> =>
  request<void>(ENDPOINTS.USUARIOS, {
    method: 'POST',
    body: usuario,
    parse: 'none',
  });

export const actualizarUsuario = (id: number, usuario: Partial<Usuario>): Promise<void> =>
  request<void>(`${ENDPOINTS.USUARIOS}/${id}`, {
    method: 'PUT',
    body: usuario,
    parse: 'none',
  });

export const buscarUsuario = (id: number): Promise<Usuario> =>
  request<Usuario>(`${ENDPOINTS.USUARIOS}/${id}`);
