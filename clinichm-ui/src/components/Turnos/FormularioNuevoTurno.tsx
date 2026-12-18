import React from "react";
import { useNuevoTurnoFormulario } from "../../hooks/useNuevoTurnoFormulario";
import { Turno } from "../../models/Turno";
import EliminarRegistro from "../common/EliminarRegistro";
import { ENTITIES } from "../../models/Entidades";
import {
  FormularioNuevoTurnoColumnaDerecha,
  FormularioNuevoTurnoColumnaIzquierda,
} from "./FormularioNuevoTurnoCampos";

const FormularioNuevoTurno: React.FC<{
  setMensajeExito: (mensaje: string | null) => void;
  turno?: Turno; // Prop opcional para edición
}> = ({ setMensajeExito, turno }) => {
  const {
    register,
    control,
    errors,
    onSubmit,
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
  } = useNuevoTurnoFormulario({ setMensajeExito, turno });

  return (
    <form
      onSubmit={onSubmit}
      className="w-full h-[calc(87vh-60px)] mt-8 px-6 py-8 bg-fondo-card rounded-[12px] border-2 border-[var(--Brand-D69E41,#D69E41)] flex flex-col gap-8 box-border overflow-auto mb-8"
    >
      <div className="flex justify-center items-start gap-24">
        {/* Columna Izquierda */}
        <FormularioNuevoTurnoColumnaIzquierda
          register={register}
          control={control}
          errors={errors}
          turno={turno}
          handleDocumentoInput={handleDocumentoInput}
          nombreEditable={nombreEditable}
          opcionesTratamiento={opcionesTratamiento}
          opcionesUsuarios={opcionesUsuarios}
        />

        {/* Columna Derecha */}
        <FormularioNuevoTurnoColumnaDerecha
          register={register}
          control={control}
          errors={errors}
          turno={turno}
          dropdownMedicoHabilitado={dropdownMedicoHabilitado}
          medicosDisponibles={medicosDisponibles}
          opcionesSucursales={opcionesSucursales}
          opcionesestados={opcionesestados}
          onEliminar={() => setMostrarModal(true)}
        />
      </div>
      {/* Muestra el modal de eliminar **/}
      {mostrarModal && (
        <EliminarRegistro
          entidad={ENTITIES.Turnos}
          id={turno!.id!}
          confirmar={true} // Cambia a true para mostrar la confirmación
          onClose={() => setMostrarModal(false)}
        />
      )}
    </form>
  );
};

export default FormularioNuevoTurno;
