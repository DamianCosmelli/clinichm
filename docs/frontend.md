# Frontend — ClinicHM UI

Documentación técnica de la aplicación web `clinichm-ui` (React 19 + Vite 6 + TypeScript 5.7 + Tailwind 4).

> Verificado el 2026-12-02 sobre la rama `Refactor`, commit `6a8d690`.
> Resultados de compilación y lint en la sección [Verificación](#12-verificación-ejecutada).

---

## 1. Resumen

SPA que consume el API de ClinicHM. Cubre turnos y agenda, recepción, pacientes, caja y cobros,
stock, usuarios/roles, ajustes de catálogos y reportes gráficos.

- **57 páginas** y **65 componentes** organizados por módulo.
- **28 servicios** de acceso al API y **28 modelos** TypeScript.
- **18 hooks** de carga de datos y **13 esquemas** Zod de validación.
- **Sin pruebas automatizadas** (no hay Vitest/Jest ni script `test`).
- Build de producción: **3,16 MB** en un único chunk JS (786 KB gzip).

---

## 2. Stack tecnológico

| Categoría | Librería | Versión |
|---|---|---|
| UI | React / React DOM | 19.1.0 |
| Bundler | Vite | 6.1.0 (instalado 6.3.5) |
| Lenguaje | TypeScript | 5.7 |
| Estilos | Tailwind CSS + `@tailwindcss/vite` | 4.0.11 |
| Componentes | `@material-tailwind/react` | 2.0.5 |
| Routing | `react-router-dom` | 6.30.0 |
| Formularios | `react-hook-form` + `@hookform/resolvers` | 7.54.2 / 4.1.3 |
| Validación | `zod` | 3.24.2 |
| Calendario | `react-big-calendar` | 1.18.0 |
| Fechas | `date-fns` + `dayjs` | 4.1.0 / 1.11.13 |
| Gráficos | `apexcharts`, `chart.js`, `recharts` | 4.5 / 4.5 / 3.0 |
| Iconos | `@heroicons/react` | 1.0.6 (+ 2.2.0 transitiva) |
| Auth | `jwt-decode` | 4.0.0 |
| Tooling | ESLint 9 (flat config) + typescript-eslint | 9.19 / 8.22 |

---

## 3. Cómo ejecutar

```bash
cd clinichm-ui
npm install
cp .env.example .env     # ajustar VITE_API_BASE_URL / VITE_API_KEY
npm run dev              # http://localhost:5173, proxy /api → http://localhost:5121
npm run build            # tsc -b && vite build
npm run lint             # eslint .
```

### Variables de entorno

| Variable | Uso | Valor por defecto en código |
|---|---|---|
| `VITE_API_BASE_URL` | Base del API | `'/'` (`src/api/config.ts:2`) |
| `VITE_API_KEY` | Header `X-API-KEY` | **clave literal hardcodeada** (`src/api/config.ts:3`) |

---

## 4. Arquitectura de la aplicación

```
main.tsx
└── <Router>
    └── <AuthProvider>            contexto de sesión (JWT en localStorage)
        └── <Layout>              navbar + sidebar + contenedor
            └── <Routes>          rutas protegidas por rol
                └── pages/*       composición de pantalla
                    ├── hooks/*   carga de datos (useState + useEffect)
                    ├── components/*  UI por módulo
                    ├── services/*     llamadas HTTP
                    └── schema/*       validación Zod
```

### Capas

| Capa | Ubicación | Responsabilidad |
|---|---|---|
| Entrada | `main.tsx`, `App.tsx` | Bootstrap, router, RBAC de rutas |
| Sesión | `utils/authContext.ts`, `utils/authProvider.tsx` | Login, logout, decodificación JWT, expiración |
| Presentación | `pages/`, `components/` | Pantallas y componentes por dominio |
| Estado/derivación | `hooks/`, `mappers/` | Carga de datos y adaptación a eventos de calendario |
| Acceso a datos | `services/`, `api/` | Llamadas `fetch` por entidad |
| Contratos | `models/`, `types/`, `declarations/`, `charts/` | Interfaces TS y augmentations de tipos |
| Validación | `schema/` | `react-hook-form` + Zod |

No hay librería de estado global (Redux, Zustand) ni de data-fetching (React Query, SWR):
el estado es local (`useState`) y el contexto de autenticación.

---

## 5. Estructura de carpetas (real)

```
clinichm-ui/
├── src/
│   ├── api/                  config.ts, endpoints.ts, apiService.ts
│   ├── assets/               68 archivos (SVG/PNG)
│   ├── charts/               augmentations de ApexCharts
│   ├── components/           65 archivos, agrupados por módulo
│   │   ├── common/           TableListados, EditableTableListados, Dropdown,
│   │   │                     BotonConIcono, EliminarRegistro, PopupNotas, Selects
│   │   ├── Layout/           Layout, navbar, menú
│   │   ├── Login/            LoginForm, PasswordReset*, CodeInput, errorPass, infoPass
│   │   └── AgendaMedica|Caja|CierreCaja|Empleados|Medicos|Pacientes|
│   │       Productos|Recepcion|Stock|Sucursales|Tratamientos|Turnos|Usuarios/
│   ├── declarations/         react-date-range.d.ts
│   ├── hooks/                18 hooks useCargar*/Use*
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
├── public/
├── Dockerfile                node:18-alpine → nginx:stable-alpine
├── nginx.conf                fallback SPA (try_files)
├── vite.config.ts            plugin React + Tailwind, proxy /api
└── eslint.config.js          flat config
```

---

## 6. Rutas y control de acceso

`PrivateRoute` compara `user.role` (claim del JWT) contra `allowedRoles`. Si no hay sesión
redirige a `/login`; si el rol no está permitido, a `/noautorizado`.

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
  ├─ loginUsuario(user, pass)  → POST api/Usuario/login  (X-API-KEY)
  ├─ AuthProvider.login(token)
  │    ├─ isTokenExpired(token) ? logout
  │    ├─ localStorage.setItem("token", token)
  │    ├─ jwtDecode → name, role, sucursal, usuarioId, exp
  │    ├─ buscarUsuario(id) → GET api/Usuario/{id}
  │    ├─ setUser(...)
  │    └─ setTimeout(logout, exp - now)
  └─ navigate según rol
```

Al recargar, el `useEffect` de `AuthProvider` reconstruye la sesión desde `localStorage`.

Puntos observados:

- El token se guarda en `localStorage` (expuesto a XSS) y se usa **solo para la UI**.
- **No se envía el header `Authorization`** en ninguna llamada: `apiService` solo agrega
  `X-API-KEY`. El JWT nunca llega al backend y, por tanto, la validación JWT del API no participa.
- No hay refresh token: al vencer (1 h) se fuerza logout.
- `logout()` ejecuta `logoutUsuario(user!.usuarioId)` con aserción no nula sobre un estado que en el
  cierre del `setTimeout` puede ser `null` (ver M-FE-05).

---

## 8. Capa de datos

### Cliente HTTP

`src/api/apiService.ts` es un wrapper mínimo de `fetch`:

```ts
apiService(input, init) → fetch(input, {
  ...init,
  headers: { 'Content-Type': 'application/json', 'X-API-KEY': apiKey, ...init.headers }
})
```

- No agrega `Authorization`.
- No maneja 401/403/500 de forma centralizada.
- No aplica timeout, reintentos ni cancelación.

### Endpoints

`src/api/endpoints.ts` construye URLs en tiempo de carga del módulo con
`new URL('api/Recurso', config.apiBaseUrl)`. Requiere que `VITE_API_BASE_URL` sea absoluta:
con el fallback `'/'`, `new URL(relativo, '/')` lanza `Invalid URL` (verificado).

### Servicios

28 módulos (`services/*.ts`), un export por operación (82 invocaciones a `apiService` en total).
El patrón repetido es:

```ts
try { const res = await apiService(url, init); if (!res.ok) throw new Error('...'); return await res.json(); }
catch (e) { console.error('...', e); throw e; }
```

Excepciones al patrón: `loginUsuario` devuelve `''` en error, `cambiarPassUsuario` devuelve
`boolean`, `eliminarService` centraliza borrados.

### Modelos

`src/models/*.ts` replica las formas del API en camelCase (`Turno`, `Paciente`, `Usuario`, `Stock`…).
El tipado del transporte es `any`-free en la práctica (1 sola anotación `: any` en todo `src/`).

---

## 9. Formularios y validación

- 79 usos de `useForm`, 24 de `zodResolver`.
- 13 archivos en `src/schema/`: un hook por formulario (`useFormularioNuevoTurno`, etc.) que
  declara el esquema Zod y devuelve `register`/`handleSubmit`/errores.
- `schemaValidate.ts` centraliza mensajes/patrones comunes.

Observación: `LoginForm` **no** usa este mecanismo; valida con estado local y saneamiento manual
(ver M-FE-08).

---

## 10. UI y estilos

- Tailwind 4 vía plugin de Vite; utilidades globales en `index.css`
  (`input-style`, `label-general`, `text-navegacion`, etc.).
- `@material-tailwind/react` aporta `Card`, `Typography`, `Tooltip`, `Dialog`, etc.
- Tablas de listado reutilizables: `TableListados`, `EditableTableListados`.
- Modales/confirmaciones: `EliminarRegistro`, `PopupNotas`.
- Calendarios: `react-big-calendar` con mappers de entidad→evento.
- Reportes: tres librerías de gráficos coexistiendo (ApexCharts, Chart.js, Recharts).

---

## 11. Build y rendimiento

Medición del build de producción:

```
dist/assets/index-*.js    3.159,49 kB │ gzip: 786,13 kB   ← chunk único
dist/assets/index-*.css      80,13 kB │ gzip:  15,11 kB
dist/assets/logo-chm-*.png  626,26 kB
```

- Vite advierte: *"Some chunks are larger than 500 kB after minification"*.
- No hay `React.lazy` ni `manualChunks`: todo el código y todas las librerías se cargan al inicio.
- `npm ls react` muestra **dos copias de React**: 19.1.0 (aplicación) y 18.3.1 (anidada dentro de
  `@material-tailwind/react@2.0.5`, cuyos peerDependencies declaran `^16 || ^17 || ^18`).
  Esto duplica runtime y puede romper hooks/contexto en componentes Material.
- `@heroicons/react` también está duplicado (1.0.6 directo + 2.2.0 transitivo).

---

## 12. Verificación ejecutada

| Comprobación | Comando | Resultado |
|---|---|---|
| Type-check | `npx tsc -b` | **OK**, sin errores |
| Lint | `npm run lint` | **OK**, sin errores ni warnings |
| Build producción | `npm run build` | **OK** en 1 m 13 s · 3.109 módulos · 1 chunk de 3,16 MB |
| Pruebas | — | **No existe** suite de pruebas ni script `test` |

---

## 13. Despliegue

- `Dockerfile`: `node:18-alpine` (build) → `nginx:stable-alpine` (runtime), puerto 80.
- `nginx.conf`: `try_files $uri $uri/ /index.html` (fallback SPA correcto).
- `docker-compose.yml`: publica `80:80`, carga `.env` como `env_file`.
- Las variables `VITE_*` se **fijan en build-time**: cambiar la API o la key exige reconstruir la imagen.

---

## 14. Puntos de mejora

Priorizados, con evidencia y propuesta, en [`mejoras.md`](./mejoras.md).
