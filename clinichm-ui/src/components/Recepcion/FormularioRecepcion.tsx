import React from 'react';
import { useFormularioRecepcionDatos } from '../../hooks/useFormularioRecepcionDatos';
import SelectMotivo from '../common/SelectMotivo';
import SelectRedSocial from '../common/SelectRedSocial';
import Dropdown from '../common/Dropdown';
import BotonConIcono from '../common/BotonConIcono';
import iconoPlus from '../../assets/icon-plus-line.svg';
import iconoInfo from '../../assets/iconoInfo.svg';
import { ROLES } from '../../utils/roles';


interface FormularioRecepcionProps {
  setMensajeExito: React.Dispatch<React.SetStateAction<string | null>>;
}

const FormularioRecepcion: React.FC<FormularioRecepcionProps> = ({ setMensajeExito }) => {
  const {
    register,
    errors,
    handleSubmit,
    onSubmit,
    handleDniChange,
    setValue,
    watch,
    sedes,
    tratamientos,
    medicosDisponibles,
    dropdownMedicoHabilitado,
    user,
  } = useFormularioRecepcionDatos({ setMensajeExito });

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="w-full h-[calc(100vh-180px)] px-6 py-8 bg-fondo-card rounded-[12px] border-2 border-[var(--Brand-D69E41,#D69E41)] flex flex-col gap-8 box-border overflow-auto mb-8 mt-11 items-center justify-center relative"
    >
      <div className="grid grid-cols-2 gap-6 w-full max-w-4xl">
        {/* Columna 1 */}
        <div className="flex flex-col gap-6 mt-70">
          <div>
            <label className="label-general">Número de Documento</label>
            <input
              {...register("dni")}
              type="text"
              placeholder="Número de documento"
              className="input-style"
              maxLength={8}
              onInput={(e) => {
                const input = e.target as HTMLInputElement;
                input.value = input.value.replace(/\D/g, ""); // Eliminar caracteres no numéricos
                if (errors.dni) errors.dni.message = undefined; // Borrar el mensaje de error
              }}
              onChange={handleDniChange}
            />
            <div className="flex justify-start items-center ml-4">
            <div className="w-4 h-4 flex justify-start items-center ">
              <img
                src={iconoInfo}
                alt="Información"
                className="w-4 h-4"
              />
            </div>
            <div className="text-[#5E5D5D] text-[12px] font-poppins font-normal leading-[19.6px] break-words">
              Puede buscar por número de celular (sin codigo de área)
            </div>
          </div>
            {errors.dni && (
              <p className="text-red-500 text-sm">{errors.dni.message}</p>
            )}
          </div>
          <div>
            <label className="label-general">
              Nombre y Apellido <span className="label-asterisco">*</span>
            </label>
            <input
              {...register("nombreApellido")}
              type="text"
              placeholder="Nombre y Apellido"
              className="input-style"
              //readOnly={!!paciente} // Hacer el input de solo lectura si hay un paciente cargado
              onInput={(e) => {
                const input = e.target as HTMLInputElement;
                input.value = input.value.replace(/[^a-zñA-ZÑ\s]/g, ""); // Eliminar caracteres no alfabéticos
                if (errors.nombreApellido) errors.nombreApellido.message = undefined; // Borrar el mensaje de error
              }}
            />
            {errors.nombreApellido && (
              <p className="text-red-500 text-sm">{errors.nombreApellido.message}</p>
            )}
          </div>
          <div>
            <label className="label-general">
              Celular <span className="label-asterisco">*</span>
            </label>
            <input
              {...register("celular")}
              type="text"
              placeholder="Celular"
              className="input-style"
              maxLength={11}
              //readOnly={!!paciente} // Hacer el input de solo lectura si hay un paciente cargado
              onInput={(e) => {
                const input = e.target as HTMLInputElement;
                input.value = input.value.replace(/\D/g, ""); // Eliminar caracteres no numéricos
                if (errors.celular) errors.celular.message = undefined; // Borrar el mensaje de error
              }}
            />
            <div className="flex justify-start items-center ml-4">
            <div className="w-4 h-4 flex justify-start items-center ">
              <img
                src={iconoInfo}
                alt="Información"
                className="w-4 h-4"
              />
            </div>
            <div className="text-[#5E5D5D] text-[12px] font-poppins font-normal leading-[19.6px] break-words">
              Codigo de area y numero (1155555555)
            </div>
          </div>
          </div>
          <div>
            <label className="label-general">Email</label>
            <input
              {...register("email")}
              type="email"
              placeholder="Email"
              className="input-style"
              //readOnly={!!paciente} // Hacer el input de solo lectura si hay un paciente cargado
              onInput={() => {
                if (errors.email) errors.email.message = undefined; // Borrar el mensaje de error
              }}
            />
            {errors.email && (
              <p className="text-red-500 text-sm">{errors.email.message}</p>
            )}
          </div>
          <div>
            <label className="label-general">Dirección</label>
            <input
              {...register("direccion")}
              type="text"
              placeholder="Dirección"
              className="input-style"
              //readOnly={!!paciente} // Hacer el input de solo lectura si hay un paciente cargado
            />
          </div>
          <div>
            <label className="label-general">Código Postal</label>
            <input
              {...register("codigoPostal")}
              type="text"
              placeholder="Código Postal"
              className="input-style"
              maxLength={4}
              //readOnly={!!paciente} // Hacer el input de solo lectura si hay un paciente cargado
              onInput={(e) => {
                const input = e.target as HTMLInputElement;
                input.value = input.value.replace(/\D/g, ""); // Eliminar caracteres no numéricos
                if (errors.codigoPostal) errors.codigoPostal.message = undefined; // Borrar el mensaje de error
              }}
            />
            <div className="flex justify-start items-center ml-4">
            <div className="w-4 h-4 flex justify-start items-center ">
              <img
                src={iconoInfo}
                alt="Información"
                className="w-4 h-4"
              />
            </div>
            <div className="text-[#5E5D5D] text-[12px] font-poppins font-normal leading-[19.6px] break-words">
              Solo números
            </div>
          </div>
          </div>
          <div>
              <label className="label-general">Medio de Publicidad</label>
            <SelectRedSocial
              {...register("metodoCaptacion")}
              name="metodoCaptacion"
              className="input-style"
              onChange={(e) => setValue("metodoCaptacion", e.target.value)} // Guardar el valor seleccionado en el estado del formulario
              value={watch("metodoCaptacion")} // Usar watch para obtener el valor actual
            />
          </div>
        </div>

        {/* Columna 2 */}
        <div className="flex flex-col gap-6 mt-70">
          <div>
            <label className="label-general">Hora de llegada</label>
            <input
              {...register("horaLlegada")}
              type="time"
              className="input-style"
              min="09:00"
              max="19:00"
              defaultValue={watch("horaLlegada")} // Precargar con la hora actual
            />
          </div>
          <div>
            <label className="label-general">
              Fecha <span className="label-asterisco">*</span>
            </label>
            <input
              {...register("fecha")}
              type="date"
              className="input-style"
              defaultValue={watch("fecha")} // Precargar con la fecha actual
            />
            {errors.fecha && (
              <p className="text-red-500 text-sm">{errors.fecha.message}</p>
            )}
          </div>
          <div>
            <Dropdown
              options={sedes.map((sede) => sede.nombre)} // Convertir a array de strings
              placeholder="Seleccione una sede"
              onChange={(value) => {
                setValue("sede", value);
              }}
              value={watch("sede")} // Usar watch para obtener el valor actual
              className="input-style"
              disabled={user?.role != ROLES.ADMIN ? true : false}// Deshabilitar si no es admin
            />
          </div>
          <div>
            <Dropdown
              options={["Piso 1", "Piso 2"]} // Array de strings directamente
              placeholder="Seleccione el piso"
              onChange={(value) => {
                setValue("piso", value === "Piso 1" ? "1" : "2");
              }}
              value={watch("piso") === "1" ? "Piso 1" : watch("piso") === "2" ? "Piso 2" : ""} // Usar watch para obtener el valor actual
              className="input-style"
            />
          </div>
          <div>
            <SelectMotivo
              {...register("motivo")}
              name="motivo"
              className="input-style"
              onChange={(e) => setValue("motivo", e.target.value)} // Guardar el valor seleccionado en el estado del formulario
              value={watch("motivo")} // Usar watch para obtener el valor actual
            />
          </div>
          <div>
            <Dropdown
              options={tratamientos.map((tratamiento) => tratamiento.nombreTratamiento)} // Convertir a array de strings
              placeholder="Seleccione un tratamiento"
              onChange={(value) => {
                setValue("tratamiento", value);
              }}
              value={watch("tratamiento")} // Usar watch para obtener el valor actual
              className="input-style"
            />
          </div>
          <div>
            <Dropdown
              options={
                    !dropdownMedicoHabilitado
                      ? ["Seleccione fecha, horario y sede"]
                      : medicosDisponibles.length > 0
                      ? medicosDisponibles.map((m: { id: number; nombre: string; apellido: string }) => `${m.nombre} ${m.apellido}`)
                      : ["No hay médicos disponibles"]
                  }
              placeholder="Seleccione un médico"
              onChange={(value) => {
                    if (!dropdownMedicoHabilitado) return;
                    const medico = medicosDisponibles.find(
                      (m) => `${m.nombre} ${m.apellido}` === value
                    );
                    setValue("medico", medico ? `${medico.nombre} ${medico.apellido}` : "");
                  }}
              value={watch("medico")} // Usar watch para obtener el valor actual
              className="input-style"
            />
          </div>
        </div>
      </div>
      <BotonConIcono
        label="Registrar"
        type="submit"
        iconSrc={iconoPlus}
        className="bg-blue-500 text-white mt-220 ml-192"
      />
    </form>
  )
};

export default FormularioRecepcion;
