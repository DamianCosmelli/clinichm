import { logError } from '../utils/logger';
import { ENDPOINTS } from '../api/endpoints';
import { Usuario } from '../models/Usuario';
import { apiService } from '../api/apiService';

export const ListaUsuarios = async (): Promise<Usuario[]> => {
  try {
    const response = await apiService(ENDPOINTS.USUARIOS, {
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Error al obtener los usuarios');
    }

    const usuarios: Usuario[] = await response.json(); // Utilizar directamente el modelo Usuario
    return usuarios.map((usuario: Usuario) => ({
      id: usuario.id,
      userName: usuario.userName,
      nombre: usuario.nombre,
      apellido: usuario.apellido,
      rolId: usuario.rolId,
      celular: usuario.celular,
      sucursalID: usuario.sucursalID, // Asegurarse de mapear sucursalID correctamente
    }));
  } catch (error) {
    logError('Error al obtener los usuarios:', error);
    throw error;
  }
};

export const crearUsuario = async (usuario: Partial<Usuario>): Promise<void> => {
  try {
    const response = await apiService(ENDPOINTS.USUARIOS, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(usuario),
    });

    if (!response.ok) {
      throw new Error('Error al crear el usuario');
    }
  } catch (error) {
    logError('Error al crear el usuario:', error);
    throw error;
  }
};

export const actualizarUsuario = async (id: number, usuario: Partial<Usuario>): Promise<void> => {
  try {
    const response = await apiService(`${ENDPOINTS.USUARIOS}/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(usuario),
    });

    if (!response.ok) {
      throw new Error('Error al actualizar el usuario');
    }
  } catch (error) {
    logError('Error al actualizar el usuario:', error);
    throw error;
  }
};
export const buscarUsuario = async (id: number): Promise<Usuario> => {
  try {
    const response = await apiService(`${ENDPOINTS.USUARIOS}/${id}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error('Error al actualizar el usuario');
    }
    const usuario: Usuario = await response.json();
    return usuario; // Retornar el usuario encontrado

  } catch (error) {
    logError('Error al actualizar el usuario:', error);
    throw error;
  }
};


