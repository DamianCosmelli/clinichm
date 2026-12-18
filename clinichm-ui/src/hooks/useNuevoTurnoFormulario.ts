import { useContext, useEffect, useState } from 'react';
import type { FormEventHandler } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { logError } from '../utils/logger';
import { AuthContext } from '../utils/authContext';
import { schema, useFormularioNuevoTurno } from '../schema/useFormularioNuevoTurno';
import { useCargarDropdownTurnoNuevo } from './useCargarDropdownTurnoNuevo';
import {
  actualizarPaciente,
  buscarPacientePorDNI,
  crearPacienteNuevoTurno,
  obtenerPacientebyId,
} from '../services/pacientesService';
import { actualizarTurno, guardarTurno } from '../services/turnosService';
import { medicosDisponiblesAgenda } from '../services/agendaService';
import { Paciente } from '../models/Paciente';
import { Turno } from '../models/Turno';

export type FormularioNuevoTurnoData = z.infer<typeof schema>;

interface UseNuevoTurnoFormularioParams {
  setMensajeExito: (mensaje: string | null) => void;
  turno?: Turno; // Prop opcional para edición
}

const fetchMedicoAgendaIds = async (
  fecha: Date,
  hora: number,
  sede: number
): Promise<number[]> => {
  try {
    const data = await medicosDisponiblesAgenda(fecha, hora, sede);
    return Array.isArray(data) ? data.map((item) => item.medicoId) : [];
  } catch (error) {
    logError('Error al cargar los médicos disponibles:', error);
    return [];
  }
};

/**
 * Lógica del formulario de alta/edición de turnos: dropdowns dependientes,
 * precarga en modo edición, búsqueda por DNI y envío a los servicios.
 */
export const useNuevoTurnoFormulario = ({
  setMensajeExito,
  turno,
}: UseNuevoTurnoFormularioParams) => {
  const { register, handleSubmit, setValue, reset, control, watch, errors } =
    useFormularioNuevoTurno();
  const {
    opcionesTratamiento,
    opcionesUsuarios,
    opcionesMedicos,
    opcionesSucursales,
    opcionesestados,
  } = useCargarDropdownTurnoNuevo(); // Usar opcionesUsuarios
  const [dropdownMedicoHabilitado, setDropdownMedicoHabilitado] = useState(false); // Estado para habilitar/deshabilitar el dropdown de médicos
  const [medicosDisponibles, setMedicosDisponibles] = useState(opcionesMedicos); // Estado para almacenar los médicos disponibles

  const [nombreEditable, setNombreEditable] = useState(true); // Estado para controlar si el nombre es editable

  const [mostrarModal, setMostrarModal] = useState(false);
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchMedicos = async () => {
      const fechaValor = watch('fecha');
      const horarioValor = watch('horario');
      const sedeValor = watch('sede');

      if (fechaValor && horarioValor && sedeValor) {
        const idsPermitidos = await fetchMedicoAgendaIds(
          new Date(fechaValor),
          parseInt(horarioValor.split(':')[0]),
          parseInt(sedeValor)
        );
        const idsSet = new Set(idsPermitidos.map((id) => Number(id)));
        // Filtrar los médicos disponibles según los IDs permitidos
        const nuevosMedicos = opcionesMedicos.filter((medico) =>
          idsSet.has(Number(medico.id))
        );
        // Agregar el médico obligatorio (id 1) a la lista de médicos disponibles
        const medicoObligatorio = opcionesMedicos.find(
          (medico) => Number(medico.id) === 1
        );
        nuevosMedicos.push(medicoObligatorio!);
        nuevosMedicos.sort((a, b) => Number(a.id) - Number(b.id)); // Ordenar por ID numéricamente

        setMedicosDisponibles(nuevosMedicos);

        setDropdownMedicoHabilitado(true);
      } else {
        setDropdownMedicoHabilitado(false);
      }
    };

    fetchMedicos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opcionesMedicos, watch('fecha'), watch('horario'), watch('sede')]);

  // Efecto para cargar los datos del formulario si se pasa un turno
  useEffect(() => {
    if (turno) {
      // Filtrar las claves que no están en el esquema
      const schemaKeys = Object.keys(schema.shape) as (keyof FormularioNuevoTurnoData)[];
      Object.entries(turno).forEach(([key, value]) => {
        if (schemaKeys.includes(key as keyof FormularioNuevoTurnoData)) {
          setValue(key as keyof FormularioNuevoTurnoData, value);
        }
      });

      const cargarDatosFormulario = async () => {
        try {
          const paciente = await obtenerPacientebyId(turno.pacienteId);
          const medico = opcionesMedicos.find((m) => m.id === turno.medicoId);
          const tratamiento = opcionesTratamiento.find((t) => t.id === turno.tratamientoId);
          const sucursal = opcionesSucursales.find((s) => s.id === turno.sucursalId);
          const usuario = opcionesUsuarios.find((u) => u.id === turno.usuarioRegistroId);

          if (paciente) {
            setValue('documento', paciente.dni || '');
            setValue(
              'nombreApellido',
              `${paciente.nombre} ${paciente.apellido}`.trim()
            );
            setValue('celular', paciente.celular || '');
          }

          if (tratamiento) {
            setValue('tratamiento', tratamiento.id.toString());
          }

          if (usuario) {
            setValue('turnoAsignadoPor', usuario.id.toString());
          }

          if (medico) {
            setValue('profesionalOEquipo', medico.id.toString());
          }

          if (sucursal) {
            setValue('sede', sucursal.id.toString());
          }

          // Establecer el estado del turno
          if (turno.confirmado) {
            const estadoTurno = opcionesestados.find(
              (s) => s.estado === 'Confirmado'
            );
            setValue('estadoTurno', estadoTurno?.id.toString() || '');
          } else {
            const estadoTurno = opcionesestados.find(
              (s) => s.estado === 'Sin Confirmar'
            );
            setValue('estadoTurno', estadoTurno?.id.toString() || '');
          }
          if (turno.cancelado) {
            const estadoTurno = opcionesestados.find(
              (s) => s.estado === 'Cancelado'
            );
            setValue('estadoTurno', estadoTurno?.id.toString() || '');
          }
          if (turno.noEncontrado) {
            const estadoTurno = opcionesestados.find(
              (s) => s.estado === 'Numero No Encontrado'
            );
            setValue('estadoTurno', estadoTurno?.id.toString() || '');
          }

          if (turno.reprogramado) {
            const estadoTurno = opcionesestados.find(
              (s) => s.estado === 'Reprogramado'
            );
            setValue('estadoTurno', estadoTurno?.id.toString() || '');
          }

          setValue('fecha', turno.fechaHora.split('T')[0]); // Extraer la fecha
          setValue('horario', turno.fechaHora.split('T')[1]); // Extraer la hora
        } catch (error) {
          logError('Error al cargar los datos del formulario:', error);
        }
      };

      cargarDatosFormulario();
    } else {
      setValue('turnoAsignadoPor', user!.usuarioId.toString());
    }
  }, [
    turno,
    setValue,
    opcionesMedicos,
    opcionesTratamiento,
    opcionesSucursales,
    opcionesUsuarios,
    opcionesestados, user
  ]);

  const onSubmit = async (data: FormularioNuevoTurnoData) => {
    try {
      if (turno) {
        // instancia el paciente asociado y si cambian los datos lo actualiza
        const pacienteUpdate = await obtenerPacientebyId(turno.pacienteId);

        if (
          pacienteUpdate.dni !== data.documento ||
          pacienteUpdate.celular !== data.celular ||
          pacienteUpdate.nombre !== data.nombreApellido.split(' ')[0] ||
          pacienteUpdate.apellido !== data.nombreApellido.split(' ')[1]
        ) {
          await actualizarPaciente(pacienteUpdate.id!, {
            nombre: data.nombreApellido.split(' ')[0] || '',
            apellido: data.nombreApellido.split(' ')[1] || '',
            celular: data.celular,
            dni: pacienteUpdate.dni,
            email: pacienteUpdate.email || '',
            direccion: pacienteUpdate.direccion || '',
            codigoPostal: pacienteUpdate.codigoPostal || '',
            medioPublicidad: pacienteUpdate.medioPublicidad || '',
            fechaNac: pacienteUpdate.fechaNac || '',
          } as Paciente);
        }

        // Actualizar turno existente
        const turnoActualizado: Turno = {
          ...turno,
          fechaHora: `${data.fecha}T${data.horario}`,
          medicoId: parseInt(data.profesionalOEquipo, 10),
          sucursalId: parseInt(data.sede, 10),
          tratamientoId: parseInt(data.tratamiento, 10),
          usuarioRegistroId: parseInt(data.turnoAsignadoPor, 10),
          asistio: false, // Propiedad obligatoria
          confirmado: false,
          cancelado: false,
          noEncontrado: false,
          reprogramado: false,
        };

        // Asignar estado según estadoTurno
        switch (data.estadoTurno) {
          case '1': // Confirmado
            turnoActualizado.confirmado = true;
            break;
          case '2': // Sin Confirmar
            // Todos en false por defecto, así que no se necesita asignar nada
            break;
          case '3': // Cancelado
            turnoActualizado.cancelado = true;
            break;
          case '4': // Reprogramado
            turnoActualizado.reprogramado = true;
            break;
          case '5': // No Encontrado
            turnoActualizado.noEncontrado = true;
            break;

        }
        await actualizarTurno(turno.id!, turnoActualizado);

        setMensajeExito('Turno actualizado');
        setTimeout(() => setMensajeExito(null), 3000);
        setTimeout(() => navigate('/'), 4000); // Redirigir después de 4 segundos
      } else {
        /** Crear nuevo turno */
        let paciente;

        // Buscar paciente por DNI
        if (data.documento) {
          paciente = await buscarPacientePorDNI(data.documento);
        }

        // Si no se encuentra el paciente, crearlo
        if (!paciente) {

          let dniValue = data.documento;
          if (!dniValue && data.celular) {
            // Tomar los últimos 8 dígitos del celular (eliminando posibles caracteres no numéricos)
            const numerosCelular = data.celular.replace(/\D/g, ''); // Elimina todo lo que no sea dígito
            dniValue = numerosCelular.slice(-8); // Toma los últimos 8 caracteres
          }

          paciente = await crearPacienteNuevoTurno({
            nombre: data.nombreApellido.split(' ')[0] || '',
            apellido: data.nombreApellido.split(' ')[1] || '',
            celular: data.celular,
            dni: dniValue, //data.documento,
            email: '',
            direccion: '',
            codigoPostal: '',
            medioPublicidad: '',
            fechaNac: null,
          } as Paciente);

          if (!paciente.id) {
            throw new Error('No se pudo obtener el ID del paciente');
          }
        } else {
          // Actualizar el celular si fue modificado
          if (paciente.celular !== data.celular) {
            await actualizarPaciente(paciente.id!, {
              // Usamos el operador ! para asegurar que paciente.id no sea undefined
              nombre: paciente.nombre,
              apellido: paciente.apellido,
              celular: data.celular,
              dni: paciente.dni,
              email: paciente.email || '',
              direccion: paciente.direccion || '',
              codigoPostal: paciente.codigoPostal || '',
              medioPublicidad: paciente.medioPublicidad || '',
              fechaNac: paciente.fechaNac || '',
            } as Paciente);
          }
        }

        // Crear el modelo de Turno
        const turno = {
          fechaHora: `${data.fecha}T${data.horario}`,
          medicoId: parseInt(data.profesionalOEquipo, 10),
          sucursalId: parseInt(data.sede, 10),
          pacienteId: paciente.id!,
          tratamientoId: parseInt(data.tratamiento, 10),
          usuarioRegistroId: parseInt(data.turnoAsignadoPor, 10),
          asistio: false, // Agregar propiedad obligatoria
        };

        // Guardar el turno
        await guardarTurno(turno);

        // Mostrar mensaje de éxito
        setMensajeExito('Turno agendado');

        // Limpiar el formulario
        setTimeout(() => setMensajeExito(null), 3000);
        reset();
        setValue('turnoAsignadoPor', user!.usuarioId.toString());
        setNombreEditable(true); // Restablecer el estado de edición del nombre
      }
    } catch (error) {
      logError('Error al guardar el turno:', error);
      setMensajeExito(null); // Asegurarse de que no se muestre el mensaje de éxito en caso de error
    }
  };

  const handleDocumentoInput: FormEventHandler<HTMLInputElement> = async (e) => {
    const input = e.target as HTMLInputElement;
    input.value = input.value.replace(/\D/g, ''); // Eliminar caracteres no numéricos

    if (input.value) {
      // Validar que el DNI no esté vacío
      try {
        const paciente = await buscarPacientePorDNI(input.value);
        if (paciente) {
          setValue(
            'nombreApellido',
            `${paciente.nombre} ${paciente.apellido}`,
            { shouldValidate: false, shouldDirty: true }
          );
          setValue('celular', paciente.celular, {
            shouldValidate: false,
            shouldDirty: true,
          });
          setNombreEditable(false); // Hacer que el nombre no sea editable
        } else {
          setValue('nombreApellido', '', {
            shouldValidate: false,
            shouldDirty: true,
          });
          setValue('celular', '', {
            shouldValidate: false,
            shouldDirty: true,
          });
          setNombreEditable(true); // Permitir edición del nombre
        }
      } catch (error) {
        logError('Error al buscar paciente por DNI:', error);
      }
    }
  };

  return {
    register,
    control,
    errors,
    setValue,
    watch,
    onSubmit: handleSubmit(onSubmit),
    handleDocumentoInput,
    opcionesTratamiento,
    opcionesUsuarios,
    opcionesSucursales,
    opcionesestados,
    dropdownMedicoHabilitado,
    medicosDisponibles,
    nombreEditable,
    mostrarModal,
    setMostrarModal,
  };
};
