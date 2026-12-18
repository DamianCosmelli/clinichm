import { useContext, useEffect, useState, type ChangeEvent, type Dispatch, type SetStateAction } from 'react';
import { logError, logInfo } from '../utils/logger';
import { ListaSucursales } from '../services/sucursalesService';
import { ListaTratamientos } from '../services/tratamientosService';
import { ListaMedicos } from '../services/medicosService';
import { actualizarPaciente, buscarPacientePorDNI, crearPacienteNuevoTurno } from '../services/pacientesService';
import { crearRecepcionPaciente } from '../services/recepcionPacientesService';
import { useFormularioNuevaRecepcion } from '../schema/useFormularioNuevaRecepcion';
import { Paciente } from '../models/Paciente';
import { useNavigate } from 'react-router-dom';
import { medicosDisponiblesAgenda } from '../services/agendaService';
import { AuthContext } from '../utils/authContext'; // Importar el contexto de autenticación
import { ROLES } from '../utils/roles';

type SedeOption = { id: number; nombre: string };
type TratamientoOption = { id: number; nombreTratamiento: string };
type MedicoOption = { id: number; nombre: string; apellido: string };

interface UseFormularioRecepcionDatosOptions {
  setMensajeExito: Dispatch<SetStateAction<string | null>>;
}

/**
 * Container logic for the reception form: catalog loading, doctor availability, DNI lookup and
 * submit. The component keeps the presentation so the DOM and event semantics stay untouched.
 */
export const useFormularioRecepcionDatos = ({
  setMensajeExito,
}: UseFormularioRecepcionDatosOptions) => {
  const [sedes, setSedes] = useState<SedeOption[]>([]);
  const [tratamientos, setTratamientos] = useState<TratamientoOption[]>([]);
  const [medicos, setMedicos] = useState<MedicoOption[]>([]);
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [dropdownMedicoHabilitado, setDropdownMedicoHabilitado] = useState(false);
  const [medicosDisponibles, setMedicosDisponibles] = useState<MedicoOption[]>(medicos); // Estado para almacenar los médicos disponibles
  const navigate = useNavigate(); // Para redirección
  const { user } = useContext(AuthContext);

  const { register, handleSubmit, reset, errors, setValue, watch } = useFormularioNuevaRecepcion();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [sucursalesData, tratamientosData, medicosData] = await Promise.all([
          ListaSucursales(),
          ListaTratamientos(),
          ListaMedicos(),
        ]);
        setSedes(sucursalesData);
        setTratamientos(tratamientosData);
        setMedicos(medicosData);

        // Si el usuario no es admin, setear la sede automáticamente
        if (user && user.role !== ROLES.ADMIN) {
          // Buscar la sede del usuario por ID o nombre según cómo esté en user
          const sedeUsuario = sucursalesData.find(s => s.id === user.usuarioData.sucursalID || s.nombre === user.sucursal);
          if (sedeUsuario) {
            setValue("sede", sedeUsuario.nombre);
          }
        }

        // Precargar fecha y hora actuales
        const now = new Date();
        const currentDate = now.toISOString().split("T")[0];
        const currentTime = now.toTimeString().substring(0, 5);
        setValue("fecha", currentDate);
        setValue("horaLlegada", currentTime);
      } catch (error) {
        logError('Error al cargar datos:', error);
      }
    };

    fetchData();
  }, [setValue, user]);

  const fetchMedicoAgendaIds = async (
    fecha: Date,
    hora: number,
    sede: number
  ): Promise<number[]> => {
    try {
      const data = await medicosDisponiblesAgenda(fecha, hora, sede);
      return Array.isArray(data) ? data.map((item) => item.medicoId) : [];
    } catch (error) {
      logError("Error al cargar los médicos disponibles:", error);
      return [];
    }
  };

  useEffect(() => {
    const fetchMedicos = async () => {
      const fechaValor = watch("fecha");
      const horarioValor = watch("horaLlegada");
      const sedeValor = sedes.find((s) => s.nombre === watch("sede"))?.id;

      if (fechaValor && horarioValor && sedeValor) {
        const idsPermitidos = await fetchMedicoAgendaIds(
          new Date(fechaValor),
          parseInt(horarioValor.split(":")[0]),
          parseInt(sedeValor.toString())
        );
        const idsSet = new Set(idsPermitidos.map((id) => Number(id)));
        // Filtrar los médicos disponibles según los IDs permitidos
        const nuevosMedicos = medicos.filter((medico) =>
          idsSet.has(Number(medico.id))
        );
        // Agregar el médico obligatorio (id 1) a la lista de médicos disponibles
        const medicoObligatorio = medicos.find(
          (medico) => Number(medico.id) === 1);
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
  }, [medicos, watch("fecha"), watch("horaLlegada"), watch("sede")]);

  const handleDniChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const inputDni = e.target.value.replace(/\D/g, '');
    setValue("dni", inputDni);

    if (inputDni.length === 8 && watch("nombreApellido") === "") {
      try {
        const pacienteEncontrado = await buscarPacientePorDNI(inputDni);
        if (pacienteEncontrado) {
          setPaciente(pacienteEncontrado);
          setValue("nombreApellido", `${pacienteEncontrado.nombre} ${pacienteEncontrado.apellido}`);
          setValue("celular", pacienteEncontrado.celular || "");
          setValue("email", pacienteEncontrado.email || "");
          setValue("direccion", pacienteEncontrado.direccion || "");
          setValue("codigoPostal", pacienteEncontrado.codigoPostal || "");
          setValue("metodoCaptacion", pacienteEncontrado.medioPublicidad || "");
        } else {
          setPaciente(null);
          setValue("nombreApellido", "");
          setValue("celular", "");
          setValue("email", "");
          setValue("direccion", "");
          setValue("codigoPostal", "");
          setValue("metodoCaptacion", "");
        }
      } catch (error) {
        logError('Error al buscar paciente por DNI:', error);
      }
    } else {
      //setPaciente(null);
    }
  };

  const onSubmit = async (data: Record<string, string>) => {
    try {
      let pacienteId: number;
      // Caso 1: Si paciente existe y hay cambios, actualizarlo
      if (paciente) {
        if (paciente.celular !== data.celular ||
            paciente.email !== data.email ||
            paciente.direccion !== data.direccion ||
            paciente.codigoPostal !== data.codigoPostal ||
            paciente.medioPublicidad !== data.medioPublicidad ||
            paciente.fechaNac !== data.fechaNac) {

          await actualizarPaciente(paciente.id!, {
            nombre: data.nombreApellido.split(" ")[0] || "",
            apellido: data.nombreApellido.split(" ").slice(1).join(" ") || "",
            celular: data.celular,
            dni: data.dni,
            email: data.email || "",
            direccion: data.direccion || "",
            codigoPostal: data.codigoPostal || "",
            medioPublicidad: data.medioPublicidad || "",
            //fechaNac: data.fechaNac || "",
          } as Paciente);
        }
        pacienteId = paciente.id!;
        setMensajeExito("Atención registrada");
      }
      // Caso 2: Si paciente es null pero encontramos uno existente por DNI
      else {
        const pacienteEncontrado = await buscarPacientePorDNI(data.dni);

        if (pacienteEncontrado) {
          pacienteId = pacienteEncontrado.id!;
          setMensajeExito("Atención registrada");
        }
        // Caso 3: Si ambos son null, crear nuevo paciente
        else {
          const nuevoPaciente = await crearPacienteNuevoTurno({
            nombre: data.nombreApellido.split(" ")[0] || "",
            apellido: data.nombreApellido.split(" ").slice(1).join(" ") || "",
            celular: data.celular || "",
            email: data.email || "",
            direccion: data.direccion || "",
            codigoPostal: data.codigoPostal || "",
            medioPublicidad: data.metodoCaptacion || "",
            dni: data.dni || "",
          });
          pacienteId = nuevoPaciente.id!;
          setMensajeExito("Paciente creado y atención registrada");
        }
      }

      const recepcionData = {
        pacienteId,
        tratamientoId: tratamientos.find((t) => t.nombreTratamiento === data.tratamiento)?.id ?? 0,
        medicoId: medicos.find((m) => `${m.nombre} ${m.apellido}` === data.medico)?.id ?? 0,
        horaIngreso: `${data.fecha}T${data.horaLlegada}:00`,
        horaAnestesia: undefined,
        estadoRecepcion: "En Espera",
        esConsulta: data.motivo === "Consulta", // Configurar esConsulta según el motivo
        piso: data.piso || "0",
        sucursalId: sedes.find((s) => s.nombre === data.sede)?.id ?? 0,
        esRetoque: data.motivo === "Retoque", // Configurar esRetoque según el motivo
        motivoConsulta: data.motivo || "",
      };
      logInfo("Datos de recepción:", recepcionData); // Log para verificar los datos antes de enviar
      await crearRecepcionPaciente(recepcionData);

      setTimeout(() => setMensajeExito(null), 3000);
      setTimeout(() => navigate("/recepcion"), 2000);
      reset();
    } catch (error) {
      //setMensajeExito("ERROR");
      logError("Error al registrar atención:", error);
    }
  };

  return {
    sedes,
    tratamientos,
    medicos,
    medicosDisponibles,
    dropdownMedicoHabilitado,
    paciente,
    user,
    register,
    errors,
    handleSubmit,
    onSubmit,
    handleDniChange,
    setValue,
    watch,
  };
};
