import { logError } from '../utils/logger';
import { useState, useEffect } from 'react';
import { ListaUsuarios } from '../services/usuariosService';
import { ListaSucursales } from '../services/sucursalesService';
import { ListaRoles } from '../services/rolesService';
import { ObtenerSesionesPorLote } from '../services/usuarioAuditService';
import { Usuario } from '../models/Usuario';
import { Sucursal } from '../models/Sucursal';
import { Rol } from '../models/Rol';

type SesionesPorUsuario = { [key: number]: { fechaHora: string; estado: string }[] };

const formatFechaHora = (fecha: Date): string =>
  `${new Date(fecha).toLocaleDateString()} - ${new Date(fecha).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

const useCargarDatosUsuarios = () => {
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [sucursales, setSucursales] = useState<Sucursal[]>([]);
  const [roles, setRoles] = useState<Rol[]>([]);
  const [sesiones, setSesiones] = useState<SesionesPorUsuario>({});

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [usuariosData, sucursalesData, rolesData] = await Promise.all([
          ListaUsuarios(),
          ListaSucursales(),
          ListaRoles(),
        ]);
        setUsuarios(usuariosData);
        setSucursales(sucursalesData);
        setRoles(rolesData);
      } catch (error) {
        logError('Error al cargar los datos:', error);
      }
    };

    fetchData();
  }, []);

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

  return { usuarios, sucursales, roles, sesiones };
};

export default useCargarDatosUsuarios;
