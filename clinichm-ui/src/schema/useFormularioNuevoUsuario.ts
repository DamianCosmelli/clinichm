import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

// Política del servidor (S7): 12–128 caracteres, sin filtro de juego de caracteres.
export const passwordRule = z
  .string()
  .min(12, "La contraseña debe tener entre 12 y 128 caracteres")
  .max(128, "La contraseña debe tener entre 12 y 128 caracteres");

const baseFields = {
  nombreApellido: z.string().min(1, "El nombre y apellido es obligatorio"),
  userName: z
    .string()
    .min(1, "El nombre de usuario es obligatorio")
    .regex(/^[a-z0-9]+$/, "Solo se permiten letras minúsculas y números"),
  celular: z
    .string()
    .min(1, "El celular es obligatorio")
    .regex(/^\d{1,11}$/, "El celular debe contener solo números y tener un máximo de 11 dígitos"),
  rolId: z.string().min(1, "El rol es obligatorio"),
  sucursalID: z.string().min(1, "La sucursal es obligatoria"),
};

export const schema = z.object({
  ...baseFields,
  password: passwordRule,
});

// En edición la contraseña es opcional: vacío conserva el hash actual.
export const schemaEditarUsuario = z.object({
  ...baseFields,
  password: z.union([z.literal(""), passwordRule]),
});

export type FormularioNuevoUsuarioData = z.infer<typeof schema>;

export const useFormularioNuevoUsuario = (options?: { optionalPassword?: boolean }) => {
  const activeSchema = options?.optionalPassword ? schemaEditarUsuario : schema;
  const { register, handleSubmit, setValue, reset, control, watch, formState } = useForm({
    resolver: zodResolver(activeSchema),
    defaultValues: {
      nombreApellido: "",
      userName: "",
      password: "",
      celular: "",
      rolId: "",
      sucursalID: "",
    },
  });

  return { register, handleSubmit, setValue, reset, control, watch, formState, errors: formState.errors }; // Incluir formState y errors
};
