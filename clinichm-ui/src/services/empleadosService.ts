import { ENDPOINTS } from '../api/endpoints';
import { Empleado } from '../models/Empleado';
import { request } from '../api/apiService';

export const ListaEmpleados = async (): Promise<Empleado[]> => {
  const data = await request<Empleado[]>(ENDPOINTS.EMPLEADOS);
  return data.map((empleado) => ({
    id: empleado.id,
    nombre: empleado.nombre,
    apellido: empleado.apellido,
    dni: empleado.dni,
  }));
};

export const obtenerEmpleadoPorId = (empleadoId: number): Promise<Empleado> =>
  request<Empleado>(`${ENDPOINTS.EMPLEADOS}/${empleadoId}`);

export const crearEmpleado = (empleado: Partial<Empleado>): Promise<void> =>
  request<void>(ENDPOINTS.EMPLEADOS, {
    method: 'POST',
    body: empleado,
    parse: 'none',
  });

export const actualizarEmpleado = (
  empleadoId: number,
  empleado: Partial<Empleado>,
): Promise<void> =>
  request<void>(`${ENDPOINTS.EMPLEADOS}/${empleadoId}`, {
    method: 'PUT',
    body: empleado,
    parse: 'none',
  });
