import React from 'react';
import { Link } from 'react-router-dom';
import iconoChevronRight from '../assets/icon-chevron-right-rounded.svg';
import ContenedorDatosPacientes from '../components/Pacientes/ContenedorDatosPacientes';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import LoadingState from '../components/common/LoadingState';
import useCargarPaciente from '../hooks/useCargarPaciente';

const PerfilPaciente: React.FC = () => {
  const { paciente, loading, error, retry } = useCargarPaciente();

  if (loading) {
    return <LoadingState message="Cargando datos del paciente..." />;
  }

  if (error) {
    return (
      <ErrorState
        message="No se pudieron cargar los datos del paciente."
        onRetry={retry}
      />
    );
  }

  if (!paciente) {
    return (
      <EmptyState
        title="Paciente no encontrado"
        description="No se encontró el paciente solicitado."
      />
    );
  }

  return (
    <div className="w-full h-screen bg-fondo-contenedor relative overflow-hidden">
      <div className="flex flex-col gap-2 px-4 py-1 -mt-2 -ml-4">
        {/* Navegación */}
        <div className="flex items-center gap-1">
          <Link to="/pacientes" className="text-navegacion">Pacientes</Link>
          <img src={iconoChevronRight} alt="chevron right" className="w-4 h-4" />
          <span className="text-navegacion">Perfil</span>
        </div>
        {/* Título */}
        <div className="relative flex items-center gap-4">
          <span className="text-subtitulo mb-4 -mt-4">Perfil</span>
        </div>
      </div>

      {/* Espaciado adicional para bajar el contenedor */}
      <div className="mt-10 mr-2">
        <div className="relative">
          <ContenedorDatosPacientes paciente={paciente} />
        </div>
      </div>
    </div>
  );
};

export default PerfilPaciente;
