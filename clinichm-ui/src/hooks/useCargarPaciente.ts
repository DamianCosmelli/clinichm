import { logError } from '../utils/logger';
import { useLocation, useNavigate } from 'react-router-dom';
import { buscarPacientePorDNI } from '../services/pacientesService';
import useAsync from './useAsync';

const useCargarPaciente = (dni?: string) => {
  const location = useLocation();
  const navigate = useNavigate();
  const dniToUse = dni || (location.state as { dni?: string } | undefined)?.dni;

  const { data, loading, error, retry } = useAsync(
    async () => {
      if (!dniToUse) {
        logError('No se recibió el DNI.');
        navigate('/pacientes');
        return null;
      }

      const pacienteEncontrado = await buscarPacientePorDNI(dniToUse);
      if (!pacienteEncontrado) {
        logError('No se encontró el paciente con el DNI proporcionado.');
        navigate('/pacientes');
        return null;
      }

      return pacienteEncontrado;
    },
    [dniToUse, navigate],
    { onError: (cause) => logError('Error al cargar el paciente:', cause) },
  );

  return { paciente: data, loading, error, retry };
};

export default useCargarPaciente;
