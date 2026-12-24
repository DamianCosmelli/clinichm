import { logError } from '../utils/logger';
import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import FormularioNuevoUsuario from '../components/Usuarios/FormularioNuevoUsuario';
import EmptyState from '../components/common/EmptyState';
import ErrorState from '../components/common/ErrorState';
import LoadingState from '../components/common/LoadingState';
import useAsync from '../hooks/useAsync';
import { actualizarUsuario, ListaUsuarios } from '../services/usuariosService';
import iconoChevronRight from '../assets/icon-chevron-right-rounded.svg';
import iconCheck from '../assets/icon-check.svg';
import { z } from 'zod';
import { schema } from '../schema/useFormularioNuevoUsuario';

type FormularioNuevoUsuarioData = z.infer<typeof schema>;

const EditarUsuario: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const { data: usuarios, loading, error, retry } = useAsync(
    () => ListaUsuarios(),
    [],
    { onError: (cause) => logError('Error al cargar los datos del usuario:', cause) },
  );

  const usuarioEncontrado = usuarios?.find((u) => u.id === Number(id));
  const usuario = usuarioEncontrado
    ? {
        userName: usuarioEncontrado.userName,
        nombreApellido: `${usuarioEncontrado.nombre} ${usuarioEncontrado.apellido}`,
        // La contraseña no se consulta: vacío conserva el hash actual al guardar.
        password: '',
        celular: usuarioEncontrado.celular,
        rolId: usuarioEncontrado.rolId.toString(),
        sucursalID: usuarioEncontrado.sucursalID.toString(),
      }
    : null;

  const handleFormSubmit = async (data: FormularioNuevoUsuarioData) => {
    try {
      await actualizarUsuario(Number(id), {
        userName: data.userName,
        nombre: data.nombreApellido.split(' ')[0] || '',
        apellido: data.nombreApellido.split(' ').slice(1).join(' ') || '',
        password: data.password || undefined,
        rolId: parseInt(data.rolId, 10),
        celular: data.celular || '', // Manejar el caso en que celular sea undefined
        sucursalID: parseInt(data.sucursalID, 10),
      });
      setMensajeExito('Usuario modificado'); // Mensaje consistente con FormularioNuevoUsuario
      setTimeout(() => {
        setMensajeExito(null);
        navigate(`/perfil-usuario/${id}`); // Redirigir al perfil del usuario
      }, 3000); // Redirigir después de 3 segundos
    } catch (error) {
      logError('Error al actualizar el usuario:', error);
      setMensajeExito('Error al actualizar el usuario'); // Mostrar mensaje de error
    }
  };

  return (
    <div className="w-full h-screen bg-fondo-contenedor relative overflow-hidden">
      <div className="flex flex-col gap-2 px-4 py-1 -mt-2 -ml-4">
        {/* Navegación */}
        <div className="flex items-center gap-1">
          <Link to="/usuarios" className="text-navegacion">Usuarios</Link>
          <img src={iconoChevronRight} alt="chevron right" className="w-4 h-4" />
          <Link to={`/perfil-usuario/${id}`} className="text-navegacion">Perfil</Link>
          <img src={iconoChevronRight} alt="chevron right" className="w-4 h-4" />
          <span className="text-navegacion">Editar</span>
        </div>
        {/* Subtítulo y mensaje de éxito */}
        <div className="relative flex justify-between items-center">
          <span className="text-subtitulo mb-4 -mt-4">Editar usuario</span>
          {mensajeExito && (
            <div className="absolute right-5 translate-x-8 inline-flex items-center gap-2 p-2 rounded-md border border-[#005B4B] bg-[#005B4B1A]">
              <img src={iconCheck} alt="Éxito" className="w-6 h-6" />
              <span className="text-[#005B4B] text-sm font-normal leading-[19.6px] font-poppins">
                Usuario modificado
              </span>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingState message="Cargando datos del usuario..." />
      ) : error ? (
        <ErrorState
          message="No se pudieron cargar los datos del usuario."
          onRetry={retry}
        />
      ) : usuario ? (
        <FormularioNuevoUsuario
          setMensajeExito={setMensajeExito}
          initialValues={usuario} // Pasar los valores iniciales al formulario
          handleFormSubmit={handleFormSubmit} // Manejar la actualización
          optionalPassword // Editar no exige contraseña; vacío conserva la actual
        />
      ) : (
        <EmptyState
          title="Usuario no encontrado"
          description="El usuario solicitado no existe o no está disponible."
        />
      )}
    </div>
  );
};

export default EditarUsuario;
