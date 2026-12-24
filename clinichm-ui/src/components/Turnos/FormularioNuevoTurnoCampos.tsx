import type { FormEventHandler } from "react";
import { Controller } from "react-hook-form";
import Dropdown from "../common/Dropdown";
import BotonConIcono from "../common/BotonConIcono";
import iconoPlus from "../../assets/icon-plus-line.svg";
import iconoEliminar from "../../assets/iconoEliminar.svg";
import iconoInfo from "../../assets/iconoInfo.svg";
import { Turno } from "../../models/Turno";
import type { useFormularioNuevoTurno } from "../../schema/useFormularioNuevoTurno";

type FormularioNuevoTurnoControl = ReturnType<typeof useFormularioNuevoTurno>["control"];
type FormularioNuevoTurnoRegister = ReturnType<typeof useFormularioNuevoTurno>["register"];
type FormularioNuevoTurnoErrors = ReturnType<typeof useFormularioNuevoTurno>["errors"];

interface ColumnaProps {
  register: FormularioNuevoTurnoRegister;
  control: FormularioNuevoTurnoControl;
  errors: FormularioNuevoTurnoErrors;
  turno?: Turno; // Prop opcional para edición
}

interface ColumnaIzquierdaProps extends ColumnaProps {
  handleDocumentoInput: FormEventHandler<HTMLInputElement>;
  nombreEditable: boolean;
  opcionesTratamiento: { id: number; nombreTratamiento: string }[];
  opcionesUsuarios: { id: number; nombre: string }[];
}

interface ColumnaDerechaProps extends ColumnaProps {
  dropdownMedicoHabilitado: boolean;
  medicosDisponibles: { id: number; nombre: string }[];
  opcionesSucursales: { id: number; nombre: string }[];
  opcionesestados: { id: number; estado: string }[];
  onEliminar: () => void;
}

export const FormularioNuevoTurnoColumnaIzquierda = ({
  register,
  control,
  errors,
  turno,
  handleDocumentoInput,
  nombreEditable,
  opcionesTratamiento,
  opcionesUsuarios,
}: ColumnaIzquierdaProps) => {
  return (
        <div className="flex flex-col gap-6">
          <div>
            <label className="label-general">Número de Documento</label>
            <input
              {...register("documento")}
              type="text"
              className="input-style disabled:bg-gray-100 disabled:text-gray-500 disabled:cursor-not-allowed"
              placeholder="Ingrese el número de documento"
              disabled={!!turno}
              maxLength={8} // Limitar a 8 caracteres
              onInput={handleDocumentoInput}
            />
            {turno &&
            (<div className="flex justify-start items-center ml-4">
            <div className="w-6 h-6 flex justify-start items-center ">
              <img
                src={iconoInfo}
                alt="Información"
                className="w-6 h-6"
              />
            </div>
            <div className="text-[#5E5D5D] text-[12px] font-poppins font-normal leading-[19.6px] break-words max-w-[380px]">
              Si se registro el turno sin documento, se tomará el número de celular como DNI.
            </div>
          </div>)}
            {errors.documento && (
              <p className="text-red-500 text-sm">{errors.documento.message}</p>
            )}
          </div>
          <div>
            <label className="label-general">
              Nombre y Apellido <span className="label-asterisco">*</span>
            </label>
            <input
              {...register("nombreApellido")}
              type="text"
              className="input-style"
              placeholder="Ingrese el nombre y apellido"
              readOnly={!nombreEditable} // Hacer que sea de solo lectura si no es editable
              onInput={(e) => {
                const input = e.target as HTMLInputElement;
                input.value = input.value.replace(/[^a-zñA-ZÑ\s]/g, ""); // Eliminar caracteres no alfabéticos
              }}
            />
            {errors.nombreApellido && (
              <p className="text-red-500 text-sm">
                {errors.nombreApellido.message}
              </p>
            )}
          </div>
          <div>
            <label className="label-general">Celular</label>
            <input
              {...register("celular")}
              type="text"
              className="input-style"
              placeholder="Ingrese el número de celular"
              maxLength={11} // Limitar a 10 caracteres
              onInput={(e) => {
                const input = e.target as HTMLInputElement;
                input.value = input.value.replace(/\D/g, ""); // Eliminar caracteres no numéricos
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
              Codigo de área y número (1155555555)
            </div>
          </div>
            {errors.celular && (
              <p className="text-red-500 text-sm">{errors.celular.message}</p>
            )}
          </div>
          <div>
            <label className="label-general">
              Tratamiento <span className="label-asterisco">*</span>
            </label>
            <Controller
              name="tratamiento"
              control={control}
              defaultValue=""
              render={({ field }) => (
                <Dropdown
                  options={opcionesTratamiento.map((t) => t.nombreTratamiento)} // Mostrar solo nombres
                  placeholder="Seleccione un tratamiento"
                  value={
                    opcionesTratamiento.find(
                      (t) => t.id.toString() === field.value
                    )?.nombreTratamiento || ""
                  }
                  onChange={(value) => {
                    const tratamiento = opcionesTratamiento.find(
                      (t) => t.nombreTratamiento === value
                    );
                    field.onChange(
                      tratamiento ? tratamiento.id.toString() : ""
                    ); // Capturar el ID
                  }}
                />
              )}
            />
          </div>
          <div>
            <label className="label-general">
              Turno asignado por <span className="label-asterisco">*</span>
            </label>
            <Controller
              name="turnoAsignadoPor"
              control={control}
              defaultValue=""
              render={({ field }) => (
                <Dropdown
                  options={opcionesUsuarios.map((u) => u.nombre)} // Mostrar nombre y apellido concatenados
                  placeholder="Seleccione un usuario"
                  value={
                    opcionesUsuarios.find(
                      (u) => u.id.toString() === field.value
                    )?.nombre || ""
                  }
                  onChange={(value) => {
                    const usuario = opcionesUsuarios.find(
                      (u) => u.nombre === value
                    );
                    field.onChange(usuario ? usuario.id.toString() : ""); // Capturar el ID
                  }}
                  disabled={true}
                />
              )}
            />
          </div>
        </div>
  );
};

export const FormularioNuevoTurnoColumnaDerecha = ({
  register,
  control,
  errors,
  turno,
  dropdownMedicoHabilitado,
  medicosDisponibles,
  opcionesSucursales,
  opcionesestados,
  onEliminar,
}: ColumnaDerechaProps) => {
  return (
        <div className="flex flex-col gap-6">
          {" "}
          {/* Subir la columna derecha */}
          <div>
            <label className="label-general">
              Fecha <span className="label-asterisco">*</span>
            </label>
            <input
              {...register("fecha")}
              type="date"
              className="input-style"
              min={new Date().toISOString().split("T")[0]}
            />
            {errors.fecha && (
              <p className="text-red-500 text-sm">{errors.fecha.message}</p>
            )}
          </div>
          <div>
            <label className="label-general">
              Horario <span className="label-asterisco">*</span>
            </label>
            <input
              {...register("horario")}
              type="time"
              className="input-style"
              min="09:00"
              max="19:00"
            />
            {errors.horario && (
              <p className="text-red-500 text-sm">{errors.horario.message}</p>
            )}
          </div>
          <div>
            <label className="label-general">
              Sede <span className="label-asterisco">*</span>
            </label>
            <Controller
              name="sede"
              control={control}
              defaultValue=""
              render={({ field }) => (
                <Dropdown
                  options={opcionesSucursales.map((s) => s.nombre)} // Mostrar solo nombres
                  placeholder="Seleccione una opción"
                  value={
                    opcionesSucursales.find(
                      (s) => s.id.toString() === field.value
                    )?.nombre || ""
                  }
                  onChange={(value) => {
                    const sucursal = opcionesSucursales.find(
                      (s) => s.nombre === value
                    );
                    field.onChange(sucursal ? sucursal.id.toString() : ""); // Capturar el ID
                  }}
                />
              )}
            />
          </div>
          <div>
            <label className="label-general">
              Medico <span className="label-asterisco">*</span>
            </label>
            <Controller
              name="profesionalOEquipo"
              control={control}
              defaultValue=""
              render={({ field }) => (
                <Dropdown
                  options={
                    !dropdownMedicoHabilitado
                      ? ["Seleccione fecha, horario y sede"]
                      : medicosDisponibles.length > 0
                      ? medicosDisponibles.map((m) => m.nombre)
                      : ["No hay médicos disponibles"]
                  }
                  placeholder="Seleccione un médico"
                  value={
                    !dropdownMedicoHabilitado
                      ? "Seleccione fecha, horario y sede"
                      : medicosDisponibles.length > 0
                      ? medicosDisponibles.find(
                          (m) => m.id.toString() === field.value
                        )?.nombre || ""
                      : "No hay médicos disponibles"
                  }
                  onChange={(value) => {
                    if (!dropdownMedicoHabilitado) return;
                    const medico = medicosDisponibles.find(
                      (m) => m.nombre === value
                    );
                    field.onChange(medico ? medico.id.toString() : "");
                  }}
                />
              )}
            />
          </div>
          <div>
            {/* Mostrar el dropdown de Estado de Turno solo si hay un turno */}
            {turno && (
              <>
                {" "}
                <label className="label-general">
                  Estado Turno <span className="label-asterisco">*</span>
                </label>
                <Controller
                  name="estadoTurno"
                  control={control}
                  defaultValue=""
                  render={({ field }) => (
                    <Dropdown
                      options={opcionesestados.map((s) => s.estado)}
                      placeholder="Seleccione el estado"
                      value={
                        opcionesestados.find(
                          (u) => u.id.toString() === field.value
                        )?.estado || ""
                      }
                      onChange={(value) => {
                        const estadoTurno = opcionesestados.find(
                          (u) => u.estado === value
                        );
                        field.onChange(
                          estadoTurno ? estadoTurno.id.toString() : ""
                        );
                      }}
                    />
                  )}
                />
              </>
            )}
          </div>
          <div className="flex justify-end mt-8 mr-4 gap-4">
            {turno && (
              <div>
                <BotonConIcono
                  label="Eliminar"
                  type="button"
                  iconSrc={iconoEliminar}
                  className="boton-con-icono-rel flex-1"
                  onClick={onEliminar}
                />
              </div>
            )}
            <div>
              <BotonConIcono
                label={turno ? "Guardar" : "Agendar"}
                type="submit"
                iconSrc={iconoPlus}
                className="boton-con-icono-rel flex-1"
              />
            </div>
          </div>
        </div>
  );
};
