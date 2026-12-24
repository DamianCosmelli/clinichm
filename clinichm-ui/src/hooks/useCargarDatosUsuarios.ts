import { logError } from '../utils/logger';
import { useEffect, useState } from 'react';
import { ListaUsuarios } from '../services/usuariosService';
import { ListaSucursales } from '../services/sucursalesService';
import { ListaRoles } from '../services/rolesService';
import { ObtenerSesionesPorLote } from '../services/usuarioAuditService';
import { Usuario } from '../models/Usuario';
import { Sucursal } from '../models/Sucursal';
import { Rol } from '../models/Rol';
import useAsync from './useAsync';

type SesionesPorUsuario = { [key: number]: { fechaHora: string; estado: string }[] };
type DatosUsuarios = { usuarios: Usuario[]; sucursales: Sucursal[]; roles: Rol[] };

const EMPTY_USUARIOS: Usuario[] = [];
const EMPTY_SUCURSALES: Sucursal[] = [];
const EMPTY_ROLES: Rol[] = [];

const formatFechaHora = (fecha: Date): string =>
  `${new Date(fecha).toLocaleDateString()} - ${new Date(fecha).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

const useCargarDatosUsuarios = () => {
  const { data, loading, error, retry } = useAsync<DatosUsuarios>(
    async () => {
      const [usuariosData, sucursalesData, rolesData] = await Promise.all([
        ListaUsuarios(),
        ListaSucursales(),
        ListaRoles(),
      ]);
      return { usuarios: usuariosData, sucursales: sucursalesData, roles: rolesData };
    },
    [],
    { onError: (cause) => logError('Error al cargar los datos:', cause) },
  );

  const usuarios = data?.usuarios ?? EMPTY_USUARIOS;
  const sucursales = data?.sucursales ?? EMPTY_SUCURSALES;
  const roles = data?.roles ?? EMPTY_ROLES;
  const [sesiones, setSesiones] = useState<SesionesPorUsuario>({});

  useEffect(() => {
    if (usuarios.length === 0) {
      return;
    }

    let cancelled = false;

    // Una sola petición por lote: la cantidad de usuarios no cambia el número de round-trips.
    const fetchSesiones = async () => {
      try {
        const sesionesData = await ObtenerSesionesPorLote(usuarios.map((usuario) => usuario.id));
        if (cancelled) {
          return;
        }

        const sesionesPorUsuario: SesionesPorUsuario = {};
        for (const sesion of sesionesData) {
          sesionesPorUsuario[sesion.usuarioId] = [
            {
              fechaHora: sesion.loginTime ? formatFechaHora(sesion.loginTime) : 'N/A',
              estado: sesion.sesion,
            },
          ];
        }

        setSesiones(sesionesPorUsuario);
      } catch (error) {
        if (!cancelled) {
          logError('Error al obtener las sesiones:', error);
        }
      }
    };

    fetchSesiones();

    return () => {
      cancelled = true;
    };
  }, [usuarios]);

  return { usuarios, sucursales, roles, sesiones, loading, error, retry };
};

export default useCargarDatosUsuarios;
