# Frontend — ClinicHM UI

Documentación técnica de la aplicación web `clinichm-ui` (React 19 + Vite 6 + TypeScript 5.7 + Tailwind 4).

> Verificado el 2026-12-02 sobre la rama `Refactor`, commit `6a8d690`.
> Resultados de compilación y lint en la sección [Verificación](#12-verificación-ejecutada).

---

## 1. Resumen

SPA que consume el API de ClinicHM. Cubre turnos y agenda, recepción, pacientes, caja y cobros,
stock, usuarios/roles, ajustes de catálogos y reportes gráficos.

- **57 páginas** y **78 componentes** organizados por módulo.
- **29 servicios** de acceso al API y **28 modelos** TypeScript.
- **24 hooks** de carga de datos y lógica de componentes, y **13 esquemas** Zod de validación.
- **27 archivos / 220 pruebas** con Vitest + Testing Library.
- Build de producción: **101 chunks JS**; entrada ~124 kB gzip + 10 kB CSS, con gráficos y calendario diferidos.

---

## 2. Stack tecnológico

| Categoría | Librería | Versión |
|---|---|---|
| UI | React / React DOM | 19.1.0 |
| Bundler | Vite | 6.1.0 (instalado 6.3.5) |
| Lenguaje | TypeScript | 5.7 |
| Estilos | Tailwind CSS + `@tailwindcss/vite` | 4.0.11 |
| Componentes | `src/components/common/ui` (local: `Card`, `Typography`, `Tooltip`, `Checkbox`) | — |
| Routing | `react-router-dom` | 6.30.0 |
| Formularios | `react-hook-form` + `@hookform/resolvers` | 7.54.2 / 4.1.3 |
| Validación | `zod` | 3.24.2 |
| Calendario | `react-big-calendar` | 1.18.0 |
| Fechas | `dayjs` | 1.11.13 |
| Gráficos | `chart.js` + `react-chartjs-2` | 4.5 / 5.3 |
| Iconos | `@heroicons/react` | 1.0.6 |
| Auth | cookie `HttpOnly` del API (sin librería en el cliente) | - |
| Tooling | ESLint 9 (flat config) + typescript-eslint | 9.19 / 8.22 |

---

## 3. Cómo ejecutar

```bash
cd clinichm-ui
npm install
cp .env.example .env     # ajustar VITE_API_BASE_URL si hace falta
npm run dev              # http://localhost:5173, proxy /api → http://localhost:5121
npm run build            # tsc -b && vite build
npm run lint             # eslint .
npm run test             # vitest run
```

### Variables de entorno

| Variable | Uso | Valor por defecto en código |
|---|---|---|
| `VITE_API_BASE_URL` | Base del API | `'/'` (`src/api/config.ts:2`) |

La autenticación no usa variables: la sesión es una cookie `HttpOnly` emitida por el API y el
navegador la reenvía en cada petición (`credentials: 'include'`).

---

## 4. Arquitectura de la aplicación

```
main.tsx
└── <Router>
    └── <AuthProvider>            contexto de sesión (hidrata con /api/auth/me)
        └── <Layout>              navbar + sidebar + contenedor
            └── <Routes>          rutas protegidas por rol
                └── pages/*       composición de pantalla
                    ├── hooks/*   carga de datos (useAsync + hooks por dominio)
                    ├── components/*  UI por módulo
                    ├── services/*     llamadas HTTP
                    └── schema/*       validación Zod
```

### Capas

| Capa | Ubicación | Responsabilidad |
|---|---|---|
| Entrada | `main.tsx`, `App.tsx` | Bootstrap, router, RBAC de rutas |
| Sesión | `utils/authContext.ts`, `utils/authProvider.tsx` | Login, logout, hidratación desde `/api/auth/me`, permisos |
| Presentación | `pages/`, `components/` | Pantallas y componentes por dominio |
| Estado/derivación | `hooks/`, `mappers/` | Carga de datos y adaptación a eventos de calendario |
| Acceso a datos | `services/`, `api/` | Llamadas `fetch` por entidad |
| Contratos | `models/`, `types/` | Interfaces TS y augmentations de tipos |
| Validación | `schema/` | `react-hook-form` + Zod |

No hay librería de estado global (Redux, Zustand) ni de data-fetching (React Query, SWR):
el estado es local (`useState`) y el contexto de autenticación.

### Estados de carga, vacío y error

`components/common/LoadingState.tsx`, `EmptyState.tsx` y `ErrorState.tsx` unifican los tres estados
de pantalla (spinner con `role="status"`, mensaje con acción opcional y alerta con botón
`Reintentar`). `hooks/useAsync.ts` expone `{ data, loading, error, retry }`, ignora el resultado de
una carga obsoleta y vuelve a ejecutar la operación en `retry` o al cambiar sus dependencias.
`Usuarios`, `Empleados`, `EditarUsuario`, `EditarPaciente` y `PerfilPaciente` los consumen;
`pages/common/Loading.tsx` es un envoltorio de `LoadingState` para el resto de las pantallas.

---

## 5. Estructura de carpetas (real)

```
clinichm-ui/
├── src/
│   ├── api/                  config.ts, endpoints.ts, apiService.ts
│   ├── assets/               67 archivos (SVG/PNG)
│   ├── components/           78 archivos, agrupados por módulo
│   │   ├── common/           TableListados, EditableTableListados, Dropdown,
│   │   │                     BotonConIcono, EliminarRegistro, PopupNotas, Selects,
│   │   │                     LoadingState, EmptyState, ErrorState
│   │   ├── Layout/           Layout, navbar, menú
│   │   ├── Login/            LoginForm, PasswordReset*, CodeInput, errorPass, infoPass
│   │   └── AgendaMedica|Caja|CierreCaja|Empleados|Medicos|Pacientes|
│   │       Productos|Recepcion|Stock|Sucursales|Tratamientos|Turnos|Usuarios/
│   ├── hooks/                24 hooks: carga de datos (useCargar*/Use*, useAsync) y lógica de
│   │                         componentes (useCajaPanel, useContenedorDatosCaja,
│   │                         useFormularioRecepcionDatos, useNuevoTurnoFormulario,
│   │                         useTurnosPorEstado)
│   ├── mappers/              mapTurnoToEvento, mapAgendaToEvento, mapRecepcionToEvento
│   ├── models/               28 interfaces de entidad
│   ├── pages/                22 páginas raíz + subcarpetas Ajustes/, Reportes/, stock/, common/
│   ├── schema/               13 archivos (useFormulario* + schemaValidate)
│   ├── services/             28 módulos de llamadas al API
│   ├── styles/               8 CSS por módulo
│   ├── types/                d3-fallbacks, heroicons
│   ├── utils/                authContext, authProvider, roles, dateUtils, expiredEvent
│   ├── App.tsx               definición de rutas y guardas
│   ├── main.tsx              punto de entrada
│   └── index.css             estilos globales Tailwind
├── public/                 logo-chm.webp (favicon, 44,9 kB) y vite.svg
├── Dockerfile                node:18-alpine → nginx:stable-alpine
├── nginx.conf                fallback SPA (try_files)
├── vite.config.ts            plugin React + Tailwind, proxy /api
└── eslint.config.js          flat config
```

---

## 6. Rutas y control de acceso

`PrivateRoute` compara `user.role` (rol de la sesión) contra `allowedRoles`. Si no hay sesión
redirige a `/login`; si el rol no está permitido, a `/noautorizado`. Es una ayuda de navegación: el
servidor vuelve a decidir con `AuthPolicies`.

| Grupo | Roles | Rutas principales |
|---|---|---|
| Administración | `Admin` | `/usuarios`, `/perfil-usuario/:id`, `/nuevo-usuario`, `/editar-usuario/:id`, `/ajustes/medicos`, `/crear-medico`, `/editar-medico/:id`, `/ajustes/sucursales`, `/crear-sucursal`, `/editar-sucursal/:id`, `/ajustes/tratamientos`, `/tratamientos/nuevo`, `/ajustes/empleados`, `/crear-empleado`, `/editar-empleado/:id` |
| Turnos | `Admin`, `Turnos` | `/nuevo-turno`, `/editarTurno` |
| Caja | `Admin`, `Caja` | `/caja`, `/cobro`, `/retiro`, `/cierre-de-caja` |
| Recepción | `Admin`, `Recepcion` | `/recepcion`, `/nueva-atencion` |
| Stock | `Admin`, `Stock` | `/stock`, `/stock/nuevo`, `/ajustes`, `/ajustes/productos`, `/productos/nuevo` |
| Compartidas | todos los roles privados | `/`, `/turnos`, `/pacientes`, `/nuevoPaciente`, `/perfilPaciente`, `/editarPaciente`, `/agenda`, `/nueva-agenda`, `/editar-agenda`, `/reportes`, `/reportes/turnos`, `/reportes/pacientes`, `/logout` |
| Públicas | — | `/login`, `/noautorizado`; fallback `*` → `/login` |

Constantes en `src/utils/roles.ts` (`ROLES`, `ROLE_GROUPS`).

---

## 7. Flujo de autenticación

```
LoginForm
  └─ AuthProvider.login(user, pass)
       └─ authService.login  → POST /api/auth/login
            ├─ 200: el API emite la cookie HttpOnly y devuelve el usuario de sesión
            ├─ setUser({name, role, sucursal, usuarioId, usuarioData, permissions})
            └─ navigate según rol
```

Al recargar, `AuthProvider` llama a `GET /api/auth/me`: si la cookie sigue vigente reconstruye el
usuario y, si no, deja la sesión vacía y el router muestra el login.

Puntos observados:

- El bundle no contiene tokens ni API keys: la cookie es `HttpOnly` y no se puede leer desde JS.
- `apiService` envía `credentials: 'include'` en todas las llamadas y no agrega headers de auth.
- Un `401` emite `auth:unauthorized`; `AuthProvider` limpia el estado y la UI vuelve al login.
- `logout()` llama a `POST /api/auth/logout`, limpia el estado y navega aunque la sesión ya haya
  expirado (M-FE-05 resuelto).

## 8. Capa de datos

### Cliente HTTP

`src/api/apiService.ts` es el único punto de salida HTTP:

```ts
request<T>(path, { method, body, query, parse, signal }) → Promise<T>   // declara el endpoint
apiService(input, init) → Response                                      // transporte crudo
```

`apiService` agrega `credentials: 'include'`, `Accept: application/json` y `Content-Type: application/json`
solo cuando hay body (los GET no lo necesitan). `request<T>` serializa el body, arma el query string
(omite `undefined`/`null` y repite arrays), parsea `json`/`blob`/`none` (con 204/205 devuelve
`undefined`) y reenvía `AbortSignal`.

- No agrega `Authorization` ni API key: la sesión viaja en la cookie (`credentials: 'include'`).
- Emite `auth:unauthorized` ante un `401` para que `AuthProvider` limpie el estado.
- Ante cualquier respuesta que no sea 2xx rechaza con `ApiError` (`api/ApiError.ts`), que expone
  `status`, `code`, `message` y `details`. El `message` se toma del cuerpo que ya devuelve el
  backend (`{ message, details }` en los filtros de 400/404 y en el 401 de login, `{ message }` en
  429, `{ code, message, traceId }` en el 500 del `ExceptionMiddleware`) con `title`/`detail` de
  ProblemDetails y `statusText` como respaldo. Cuando el cuerpo trae `code`, tiene prioridad sobre el
  `HTTP_<status>` que sintetiza el cliente; el `traceId` del 500 permite correlacionar con el log del
  API aunque `ApiError` todavía no lo exponga.
- Salvo el `401` (que vuelve al login), publica una notificación de error para que el usuario vea
  qué pasó. Un `403` mantiene la sesión y notifica el motivo del servidor. Un llamador que trata
  el rechazo como parte de su flujo pasa `skipErrorNotification`.
- No aplica timeout ni reintentos; la cancelación viaja con el `signal` del llamador.

### Endpoints

`src/api/endpoints.ts` resuelve cada ruta contra `window.location.origin`, de modo que el fallback
`'/'` produce URLs del mismo origen (proxy de Vite en desarrollo, nginx en producción). Una URL
absoluta en `VITE_API_BASE_URL` solo es necesaria si el API vive en otro origen.

### Servicios

29 módulos (`services/*.ts`), un export por operación. `authService.ts` concentra
`login`/`logout`/`fetchCurrentUser`/`changePassword` contra `/api/auth/*`.
Cada servicio es una declaración de endpoint sobre `request<T>`:

```ts
export const obtenerPacientebyId = (id: number): Promise<Paciente> =>
  request<Paciente>(`${ENDPOINTS.PACIENTES}/${id}`);
```

Los servicios no inspeccionan `response.ok` ni registran por consola: todo rechazo HTTP llega como
`ApiError` con su `status` hasta la vista, que decide si lo muestra, lo traduce a un valor de su
contrato o lo vuelve a lanzar. `login`, `fetchCurrentUser` y `changePassword` siguen ese contrato
(`AuthProvider` traduce solo el 401 de login a "credenciales inválidas"; `LoginForm` y
`PasswordResetForm` capturan el rechazo). Excepciones al patrón: `buscarPacientePorDNI` devuelve
`null` ante un 404 sin mostrar notificación, `eliminarService` centraliza borrados y
`DolarHoyService` usa `fetch` propio porque consulta una API externa.

### Carga por lote de auditorías

La pantalla de Usuarios necesitaba la última sesión de cada usuario. Antes hacía una petición por
usuario (`for await` sobre `ObtenerUsuarioAudit`), así que el tiempo crecía con la plantilla
(M-FE-04). Ahora:

- `GET /api/UsuarioAudit/sessions?userIds=1&userIds=2&...` devuelve la sesión más reciente de cada
  usuario en una sola llamada (`UsuarioAuditRespDTO`, con `Sesion` calculada en el servidor). Acepta
  hasta `UsuarioAuditController.MaxUsersPerRequest = 200` ids por petición; sin ids responde `400`.
- `ObtenerSesionesPorLote` (`services/usuarioAuditService.ts`) arma la query reiterando `userIds` y
  `useCargarDatosUsuarios` la consume una sola vez, con la cantidad de usuarios que sea.
- `ObtenerUsuarioAudit` (`/api/UsuarioAudit/{id}`) sigue entregando el historial de hasta cinco
  sesiones que usa el perfil del usuario.

El endpoint por lote agrupa en la base (`GROUP BY UsuarioId` sobre el `MAX(Id)`) y trae solo esas
filas, así que tampoco hace una consulta por usuario.

### Errores y notificaciones

- `utils/notification.ts` publica `app:notify` sobre `window`; así la capa de datos no importa
  React. `components/common/NotificationProvider.tsx` escucha el evento, muestra el aviso y lo
  descarta a los 6 s o cuando el usuario lo cierra.
- `components/common/ErrorBoundary.tsx` envuelve la aplicación en `main.tsx`: si el render de un
  módulo falla, muestra una pantalla de recuperación con reintento (que resetea el subárbol) en
  lugar de dejar la página en blanco. Acepta un `fallback` por módulo.
- `utils/logger.ts` es el único lugar que llama a `console`. Su rama está condicionada a
  `import.meta.env.DEV`, así que esbuild la elimina en el build de producción; la regla ESLint
  `no-console` impide que otro archivo lo reintroduzca, y `esbuild.drop: ['console']` en
  `vite.config.ts` borra además los avisos de las dependencias.

### Modelos

`src/models/*.ts` replica las formas del API en camelCase (`Turno`, `Paciente`, `Usuario`, `Stock`…).
El tipado del transporte es `any`-free en la práctica (1 sola anotación `: any` en todo `src/`).

---

## 9. Formularios y validación

- 79 usos de `useForm`, 24 de `zodResolver`.
- 13 archivos en `src/schema/`: un hook por formulario (`useFormularioNuevoTurno`, etc.) que
  declara el esquema Zod y devuelve `register`/`handleSubmit`/errores.
- `schemaValidate.ts` centraliza mensajes/patrones comunes.

Observación: `LoginForm` no usa Zod; desde T0.7 no filtra ni trunca la contraseña y delega la
regla de fortaleza al servidor (M-FE-08 resuelto).

---

## 10. UI y estilos

- Tailwind 4 vía plugin de Vite; utilidades globales en `index.css`
  (`input-style`, `label-general`, `text-navegacion`, etc.).
- Las primitivas (`Card`, `Typography`, `Tooltip`, `Checkbox`) viven en `components/common/ui`, sin
  dependencia externa: se retiró `@material-tailwind/react`, que fijaba React 18.
- Tablas de listado reutilizables: `TableListados`, `EditableTableListados`.
- Modales/confirmaciones: `EliminarRegistro`, `PopupNotas`.
- Calendarios: `react-big-calendar` con mappers de entidad→evento.
- Componentes descompuestos: `Caja`, `TurnosPorEstado`, `FormularioRecepcion`,
  `FormularioNuevoTurno` y `ContenedorDatosCaja` delegan estado y efectos en hooks
  (`useCajaPanel`, `useTurnosPorEstado`, `useFormularioRecepcionDatos`,
  `useNuevoTurnoFormulario`, `useContenedorDatosCaja`) y la presentación en subcomponentes;
  sus archivos quedan por debajo de 400 líneas.
- Reportes: Chart.js (`react-chartjs-2`) en caja y reportes; el chunk `vendor-charts` se carga al abrir esas pantallas.

---

## 11. Build y rendimiento

Medición del build de producción:

```
dist/assets/index-*.js                64,53 kB │ gzip:  19,22 kB   ← entrada
dist/assets/vendor-react-*.js        186,78 kB │ gzip:  58,67 kB
dist/assets/vendor-*.js              109,19 kB │ gzip:  41,97 kB
dist/assets/vendor-router-*.js        12,54 kB │ gzip:   4,60 kB
dist/assets/vendor-forms-*.js         80,46 kB │ gzip:  22,11 kB   ← diferido
dist/assets/vendor-calendar-*.js     105,76 kB │ gzip:  32,42 kB   ← diferido
dist/assets/vendor-charts-*.js       168,43 kB │ gzip:  57,81 kB   ← diferido
dist/assets/index-*.css               54,09 kB │ gzip:  10,45 kB
```

- La entrada solo importa de forma estática `vendor-react`, `vendor-router` y `vendor`: el arranque
  pesa **~124 kB gzip** más 10 kB de CSS.
- `npm ls` muestra una sola librería de gráficos (`chart.js` 4.5.0 con `react-chartjs-2` 5.3.0) y
  una sola de fechas (`dayjs` 1.11.13); en T2.9 se retiraron `apexcharts`, `react-apexcharts`,
  `date-fns` y `react-date-range`.
- `React.lazy` + `Suspense` en `App.tsx`: cada pantalla es su propio chunk; `Login` y las guardas
  quedan estáticas.
- `manualChunks` en `vite.config.ts` separa `vendor-react`, `vendor-router`, `vendor-charts`,
  `vendor-calendar`, `vendor-forms` y el resto en `vendor`.
- `esbuild.drop: ['console']` (solo en `build`) deja el bundle sin ninguna llamada a `console`,
  propias o de dependencias.
- `npm ls react` muestra **una sola copia**: 19.1.0. `@heroicons/react` quedó en 1.0.6.

---

## 12. Verificación ejecutada

| Comprobación | Comando | Resultado |
|---|---|---|
| Type-check | `npm run typecheck` | **OK**, sin errores |
| Lint | `npm run lint` | **OK**, sin errores ni warnings |
| Build producción | `npm run build` | **OK** · 101 chunks JS · entrada ≈ 124 kB gzip · 0 llamadas a `console` |
| Pruebas | `npm run test` | **OK** · 27 archivos / 220 pruebas (Vitest + Testing Library) |
| React único | `npm ls react` | **OK** · 19.1.0 en todo el árbol |

---

## 13. Despliegue

- `Dockerfile`: `node:18-alpine` (build) → `nginx:stable-alpine` (runtime), puerto 80.
- `nginx.conf`: `try_files $uri $uri/ /index.html` (fallback SPA correcto).
- `docker-compose.yml`: publica `80:80`, carga `.env` como `env_file`.
- Las variables `VITE_*` se **fijan en build-time**: cambiar la API o la key exige reconstruir la imagen.

---

## 14. Puntos de mejora

Priorizados, con evidencia y propuesta, en [`mejoras.md`](./mejoras.md).
