import { ENDPOINTS } from '../api/endpoints';
import { Producto } from '../models/Producto';
import { request } from '../api/apiService';

export const ListaProductos = async (): Promise<Producto[]> => {
  const data = await request<Producto[]>(ENDPOINTS.PRODUCTOS);
  return data.map((producto) => ({
    id: producto.id,
    categoriaProdId: producto.categoriaProdId,
    nombre: producto.nombre,
    noAutoDescontable: producto.noAutoDescontable,
  }));
};

export const actualizarProducto = (
  productoId: number,
  producto: Partial<Producto>,
): Promise<void> =>
  request<void>(`${ENDPOINTS.PRODUCTOS}/${productoId}`, {
    method: 'PUT',
    body: producto,
    parse: 'none',
  });

export const crearProducto = (producto: Partial<Producto>): Promise<void> =>
  request<void>(ENDPOINTS.PRODUCTOS, {
    method: 'POST',
    body: producto,
    parse: 'none',
  });

export const obtenerProductoPorId = (productoId: number): Promise<Producto> =>
  request<Producto>(`${ENDPOINTS.PRODUCTOS}/${productoId}`);
