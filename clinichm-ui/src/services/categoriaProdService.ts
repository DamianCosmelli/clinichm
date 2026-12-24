import { ENDPOINTS } from '../api/endpoints';
import { CategoriaProd } from '../models/CategoriaProd';
import { request } from '../api/apiService';

export const ListaCategoriasProd = async (): Promise<CategoriaProd[]> => {
  const data = await request<CategoriaProd[]>(ENDPOINTS.CATEGORIAS_PROD);
  return data.map((categoria) => ({
    id: categoria.id,
    nombre: categoria.nombre,
  }));
};
