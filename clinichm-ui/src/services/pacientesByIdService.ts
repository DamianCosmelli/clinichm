import { ENDPOINTS } from '../api/endpoints';
import { request } from '../api/apiService';

interface PacienteResumen {
  id: number;
  nombre: string;
  apellido: string;
  celular: string;
  email: string;
}

export const PacienteById = async (pacienteId: number) => {
  const paciente = await request<PacienteResumen>(`${ENDPOINTS.PACIENTES}/${pacienteId}`);
  return {
    id: paciente.id,
    nombre: `${paciente.nombre} ${paciente.apellido}`,
    celular: paciente.celular,
    email: paciente.email,
  };
};
