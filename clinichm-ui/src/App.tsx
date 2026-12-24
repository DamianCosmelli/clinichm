// src/App.tsx
import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import Layout from './components/Layout/Layout';
import Login from './pages/Login';
import NoAutorizado from './pages/common/NoAutorizado';
import { ROLES, ROLE_GROUPS } from './utils/roles';
import { AuthProvider } from './utils/authProvider';
import { PrivateRoute } from './components/PrivateRoute';

// Cada pantalla se carga en su propio chunk: el arranque no descarga el calendario, los gráficos
// de reportes ni los formularios de ajustes. `Login` queda estático porque es la primera pantalla
// de una sesión sin cookie.
const Turnos = lazy(() => import('./pages/Turnos'));
const NuevoTurno = lazy(() => import('./pages/NuevoTurno'));
const Logout = lazy(() => import('./pages/Logout'));
const Usuarios = lazy(() => import('./pages/Usuarios'));
const Pacientes = lazy(() => import('./pages/Pacientes'));
const Medicos = lazy(() => import('./pages/Ajustes/Medicos/Medicos'));
const Sucursales = lazy(() => import('./pages/Ajustes/Sucursales/Sucursales'));
const Tratamientos = lazy(() => import('./pages/Ajustes/Tratamientos/Tratamientos'));
const Productos = lazy(() => import('./pages/Ajustes/Productos/Productos'));
const Empleados = lazy(() => import('./pages/Ajustes/Empleados/Empleados'));
const Agenda = lazy(() => import('./pages/Agenda'));
const Recepcion = lazy(() => import('./pages/Recepcion'));
const Caja = lazy(() => import('./pages/Caja'));
const Cobro = lazy(() => import('./pages/Cobro'));
const Retiro = lazy(() => import('./pages/Retiro'));
const NuevaAgenda = lazy(() => import('./pages/NuevaAgenda'));
const EditarAgenda = lazy(() => import('./pages/EditarAgenda'));
const NuevoPaciente = lazy(() => import('./pages/NuevoPaciente'));
const PerfilPaciente = lazy(() => import('./pages/PerfilPaciente'));
const EditarPaciente = lazy(() => import('./pages/EditarPaciente'));
const EditarTurno = lazy(() => import('./pages/EditarTurno'));
const Ajustes = lazy(() => import('./pages/Ajustes/Ajustes'));
const PerfilUsuario = lazy(() => import('./pages/PerfilUsuario'));
const NuevoUsuario = lazy(() => import('./pages/NuevoUsuario'));
const EditarUsuario = lazy(() => import('./pages/EditarUsuario'));
const NuevaAtencion = lazy(() => import('./pages/NuevaAtencion'));
const CierreDeCaja = lazy(() => import('./pages/CierreDeCaja'));
const PerfilMedico = lazy(() => import('./pages/Ajustes/Medicos/PerfilMedico'));
const CrearMedico = lazy(() => import('./pages/Ajustes/Medicos/CrearMedico'));
const EditarMedico = lazy(() => import('./pages/Ajustes/Medicos/EditarMedico'));
const PerfilSucursal = lazy(() => import('./pages/Ajustes/Sucursales/PerfilSucursal'));
const CrearSucursal = lazy(() => import('./pages/Ajustes/Sucursales/CrearSucursal'));
const EditarSucursal = lazy(() => import('./pages/Ajustes/Sucursales/EditarSucursal'));
const PerfilEmpleado = lazy(() => import('./pages/Ajustes/Empleados/PerfilEmpleado'));
const CrearEmpleado = lazy(() => import('./pages/Ajustes/Empleados/CrearEmpleado'));
const EditarEmpleado = lazy(() => import('./pages/Ajustes/Empleados/EditarEmpleado'));
const CrearTratamiento = lazy(() => import('./pages/Ajustes/Tratamientos/CrearTratamiento'));
const CrearProducto = lazy(() => import('./pages/Ajustes/Productos/CrearProducto'));
const Reportes = lazy(() => import('./pages/Reportes/Reportes'));
const TurnosReportes = lazy(() => import('./pages/Reportes/Turnos/ReporteTurnos'));
const PacientesReportes = lazy(() => import('./pages/Reportes/Paciente/ReportePacientes'));
const Stock = lazy(() => import('./pages/stock/Stock'));
const NuevoIngreso = lazy(() => import('./pages/stock/NuevoIngreso'));

const Cargando = () => (
  <div role="status" className="flex min-h-[40vh] items-center justify-center p-8">
    <span className="text-sm text-slate-600">Cargando…</span>
  </div>
);

const App: React.FC = () => {
  return (
    <Router>
      <AuthProvider>
      <Layout>
        <Suspense fallback={<Cargando />}>
        <Routes>
          
          {/* Rutas públicas */}
          <Route path="/login" element={<Login />} />
          <Route path="/noautorizado" element={<NoAutorizado />} />

          {/* Rutas SOLO ADMINISTRADOR */}
          <Route element={<PrivateRoute allowedRoles={[ROLES.ADMIN]} />}>
            <Route path="/usuarios" element={<Usuarios />} />
            <Route path="/perfil-usuario/:id" element={<PerfilUsuario />} />
            <Route path="/nuevo-usuario" element={<NuevoUsuario />} />
            <Route path="/editar-usuario/:id" element={<EditarUsuario />} />

            {/*<Route path="/ajustes" element={<Ajustes />} />*/}

            <Route path="/ajustes/medicos" element={<Medicos />} />
            <Route path="/perfil-medico/:id" element={<PerfilMedico />} /> 
            <Route path="/crear-medico" element={<CrearMedico />} /> 
            <Route path="/editar-medico/:id" element={<EditarMedico />} /> 

            <Route path="/ajustes/sucursales" element={<Sucursales />} />
            <Route path="/perfil-sucursal/:id" element={<PerfilSucursal />} />
            <Route path="/crear-sucursal" element={<CrearSucursal />} />
            <Route path="/editar-sucursal/:id" element={<EditarSucursal />} />

            <Route path="/ajustes/tratamientos" element={<Tratamientos />} />
            <Route path="/tratamientos/nuevo" element={<CrearTratamiento />} />

           {/* <Route path="/ajustes/productos" element={<Productos />} />*/}
           {/* <Route path="/productos/nuevo" element={<CrearProducto />} />*/}

            <Route path="/ajustes/empleados" element={<Empleados />} />     
            <Route path="/perfil-empleado/:id" element={<PerfilEmpleado />} />
            <Route path="/crear-empleado" element={<CrearEmpleado />} />
            <Route path="/editar-empleado/:id" element={<EditarEmpleado />} />
          </Route>

          {/* Rutas SOLO TURNOS */}
          <Route element={<PrivateRoute allowedRoles={[ROLES.ADMIN, ROLES.TURNOS]} />}>
            <Route path="/nuevo-turno" element={<NuevoTurno />} />
            <Route path="/editarTurno" element={<EditarTurno />} />
          </Route>

          {/* Rutas SOLO CAJA */}
          <Route element={<PrivateRoute allowedRoles={[ROLES.ADMIN,ROLES.CAJA]} />}>
            <Route path="/caja" element={<Caja />} />
            <Route path="/cobro" element={<Cobro />} />
            <Route path="/retiro" element={<Retiro />} />
            <Route path="/cierre-de-caja" element={<CierreDeCaja />} />
          </Route>
          
          {/* Rutas SOLO RECEPCION */}
          <Route element={<PrivateRoute allowedRoles={[ROLES.ADMIN, ROLES.RECEPCION]} />}>
            <Route path="/recepcion" element={<Recepcion />} />
            <Route path="/nueva-atencion" element={<NuevaAtencion />} />
          </Route>

          {/* Rutas SOLO STOCK */}
          <Route element={<PrivateRoute allowedRoles={[ROLES.ADMIN, ROLES.STOCK]} />}>
            <Route path="/stock" element={<Stock />} />
            <Route path="/stock/nuevo" element={<NuevoIngreso />} />
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="/ajustes/productos" element={<Productos />} />
            <Route path="/productos/nuevo" element={<CrearProducto />} />
          </Route>
          
          {/* Rutas COMPARTIDAS POR ROLES */}
          <Route element={<PrivateRoute allowedRoles={[...ROLE_GROUPS.ALL_PRIVATE]} />}>
            <Route path="/" element={<Turnos />} />
            <Route path="/turnos" element={<Turnos />} />

            <Route path="/pacientes" element={<Pacientes />} />
            <Route path="/nuevoPaciente" element={<NuevoPaciente />} />
            <Route path="/perfilPaciente" element={<PerfilPaciente />} />
            <Route path="/editarPaciente" element={<EditarPaciente />} />
            
            <Route path="/agenda" element={<Agenda />} />
            <Route path="/nueva-agenda" element={<NuevaAgenda />} />
            <Route path="/editar-agenda" element={<EditarAgenda />} />

            <Route path="/reportes" element={<Reportes />} /> 
            <Route path="/reportes/turnos" element={<TurnosReportes />} />
            <Route path="/reportes/pacientes" element={<PacientesReportes />} />

            <Route path="/logout" element={<Logout />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/login" replace />} />

          {/* Agrega más rutas según sea necesario */}
        </Routes>
        </Suspense>
      </Layout>
      </AuthProvider>
    </Router>
  );
};

export default App;
