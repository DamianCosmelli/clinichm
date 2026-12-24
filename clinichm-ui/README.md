# ClinicHM UI

![React](https://img.shields.io/badge/React-19.1.0-61DAFB)
![Vite](https://img.shields.io/badge/Vite-6.1.0-646CFF)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6)
![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-4.0.11-38B2AC)

Interfaz web para la gestión de turnos, pacientes, caja, stock y operaciones administrativas de la clínica.

> Documentación ampliada: [`docs/`](../docs/README.md) · Mejoras priorizadas: [`docs/mejoras.md`](../docs/mejoras.md) · Plan de ejecución ODD: [`odd/`](../odd/README.md)

---

## Tecnologías

| Tecnología | Versión | Propósito |
|---|---|---|
| React | 19.1.0 | UI dinámica |
| Vite | 6.1.0 | Bundler de desarrollo |
| TypeScript | 5.7 | Tipado estático |
| Tailwind CSS | 4.0.11 | Estilos utilitarias |
| React Router | 6.30.0 | Navegación cliente con RBAC |
| react-hook-form | 7.54.2 | Manejo de formularios |
| Zod | 3.24.2 | Validación de esquemas |
| @hookform/resolvers | 4.1.3 | Integración hookform + Zod |
| react-big-calendar | 1.18.0 | Calendario de turnos/agenda |
| dayjs | 1.11.13 | Manipulación de fechas |
| chart.js / react-chartjs-2 | 4.5 / 5.3 | Gráficos y reportes |
| @heroicons/react | 1.0.6 | Íconos SVG |

---

## Funcionalidades principales

- **Autenticación** — Sesión por cookie `HttpOnly` contra `/api/auth/*`, protección por roles en rutas
- **Turnos** — Calendario interactivo, creación, edición y cambio de estado
- **Recepción** — Registro de ingreso/egreso con calendario y seguimiento
- **Pacientes** — ABM, búsqueda, perfil clínico
- **Usuarios** — ABM, roles, historial de sesiones
- **Médicos** — Gestión de profesionales y agenda
- **Empleados** — Gestión de personal
- **Productos** — ABM con categorías
- **Stock** — Control de inventario, ingresos, transferencias
- **Caja** — Movimientos, cobros, cierres de caja
- **Sucursales** — Gestión de sucursales
- **Tratamientos** — Catálogo de tratamientos
- **Reportes** — Gráficos y métricas (turnos, pacientes, stock, vencimientos)

---

## Estructura del proyecto

```
clinichm-ui/
├── src/
│   ├── api/                    # Configuración de endpoints y fetch wrapper
│   │   ├── apiService.ts       # request<T> + fetch con credentials: 'include' (sin headers de auth)
│   │   ├── config.ts           # Variables de entorno
│   │   └── endpoints.ts        # Definición de endpoints
│   ├── assets/                 # Íconos SVG e imágenes
│   ├── components/             # Componentes reutilizables por módulo
│   │   ├── AgendaMedica/
│   │   ├── Caja/
│   │   ├── CierreCaja/
│   │   ├── common/             # Componentes genéricos (tablas, botones, selects)
│   │   ├── Empleados/
│   │   ├── Layout/             # Layout principal, navbar, menú
│   │   ├── Login/              # Login y reset de contraseña
│   │   ├── NavBar/             # Navegación superior
│   │   ├── Medicos/
│   │   ├── Pacientes/
│   │   ├── Productos/
│   │   ├── Recepcion/
│   │   ├── Stock/
│   │   ├── Sucursales/
│   │   ├── Tratamientos/
│   │   ├── Turnos/
│   │   └── Usuarios/
│   ├── hooks/                  # Custom hooks por funcionalidad
│   ├── mappers/                # Mapeo de entidades a eventos de calendario
│   ├── models/                 # Interfaces TypeScript (28 modelos)
│   ├── pages/                  # Páginas principales de la aplicación
│   │   ├── Ajustes/            # CRUDs de empleados, médicos, productos, etc.
│   │   ├── common/             # Home, ErrorPage, Loading, NoAutorizado
│   │   ├── Reportes/           # Reportes de pacientes, stock, turnos
│   │   └── stock/              # Stock y nuevos ingresos
│   ├── schema/                 # Esquemas de validación Zod
│   ├── services/               # Llamadas a API por entidad
│   ├── styles/                 # Estilos CSS específicos
│   ├── types/                  # Type declarations adicionales
│   ├── utils/                  # Auth context, roles, utilidades de fecha
│   ├── App.tsx                 # Componente raíz con routing basado en roles y páginas diferidas
│   └── main.tsx                # Punto de entrada
├── Scripts/                    # Verificación del inventario del README (verify-readme-inventory.ps1)
├── public/                     # Archivos estáticos (logo-chm.webp como favicon)
├── Dockerfile                  # Build multi-stage (node → nginx)
├── docker-compose.yml          # Orquestación producción
├── nginx.conf                  # Configuración de nginx para SPA
├── package.json                # Dependencias y scripts
├── .env.example                # Variables de entorno de ejemplo
├── vite.config.ts              # Configuración de Vite (proxy /api)
├── tsconfig.json               # TypeScript project references
└── eslint.config.js            # ESLint flat config
```

---

## Inventario

| Elemento | Cantidad | Origen |
|---|---|---|
| Páginas | 57 | `src/pages/**/*.tsx` (sin pruebas) |
| Componentes | 78 | `src/components/**/*.tsx` (sin pruebas) |
| Hooks | 24 | `src/hooks/*.ts(x)` (sin pruebas) |
| Modelos | 28 | `src/models/*.ts` |
| Archivos de prueba | 27 | `src/**/*.test.ts(x)` |
| Pruebas | 220 | `npm run test` (Vitest) |

`Scripts/verify-readme-inventory.ps1` compara esta tabla con el código en CI (con el reporte JSON de Vitest).

---

## Configuración

1. Instalar dependencias:

```bash
npm install
```

2. Crear el archivo `.env` a partir del ejemplo:

```bash
cp .env.example .env
```

3. Ajustar las variables de entorno:

| Variable | Descripción |
|---|---|
| `VITE_API_BASE_URL` | Base de la API. Usar `/` para mismo origen: en desarrollo el proxy de Vite reenvía `/api` y en producción nginx lo hace. Una URL absoluta solo si la API vive en otro origen. |

> La autenticación no usa variables de entorno: la sesión es una cookie `HttpOnly` emitida por la
> API. El frontend solo necesita que el origen de la API sea el mismo (o esté permitido en CORS con
> credenciales).

> **Base relativa:** `ENDPOINTS` resuelve cada ruta contra `window.location.origin`. Con
> `VITE_API_BASE_URL=/` el resultado es absoluto y del mismo origen; `new URL('api/Medicos', '/')`
> lanzaba `TypeError: Invalid URL` y rompía el módulo al importarse.

---

## Ejecución

### Desarrollo

```bash
npm run dev
```

El servidor de desarrollo se levanta en `http://localhost:5173` con proxy automático de `/api` hacia `http://localhost:5121`.

### Producción / Preview

```bash
npm run build
npm run preview
```

### Docker

```bash
cp .env.example .env   # ajustar VITE_API_BASE_URL si la API no está en el mismo origen
docker-compose up -d
```

Sirve los archivos estáticos vía nginx en el puerto 80.

**Mismo origen:** nginx expone `location /api/` y hace proxy a `http://clinichm-api:80` conservando
el prefijo `/api`. Por eso el contenedor de la UI y el de la API comparten la red `clinichm-net`
(declarada como red `default` en ambos `docker-compose.yml`). Orden de arranque:

```bash
cd clinichm-api && docker-compose up -d --build
cd clinichm-ui  && docker-compose up -d --build
```

El upstream se resuelve por request (`resolver 127.0.0.11`), así nginx puede arrancar antes que la
API. El límite de cuerpo sube a 25 MB para no romper las importaciones de Excel que ahora pasan por
el proxy.

---

## Roles y control de acceso

La aplicación mantiene el RBAC visual **en el cliente** mediante `PrivateRoute`, pero el control
real lo aplica el servidor: cada controlador declara una política de `AuthPolicies` y
`MapControllers().RequireAuthorization()` cierra el resto. Ver
[ADR-001](../docs/adr/ADR-001-autenticacion-y-autorizacion.md) y la
[Etapa 0](../odd/tasks/etapa-0-contencion-seguridad.md).

| Rol | Valor en código | Acceso |
|---|---|---|
| Admin | `Admin` | Todas las rutas |
| Turnos | `Turnos` | Turnos, agenda, pacientes |
| Caja | `Caja` | Caja, cobros, cierres |
| Recepción | `Recepcion` | Recepción, pacientes, turnos |
| Stock | `Stock` | Productos, stock |

Los valores viven en `src/utils/roles.ts` (`ROLES` y `ROLE_GROUPS`).

> El rol y los permisos llegan desde `GET /api/auth/me` y se usan para mostrar u ocultar rutas; el
> control real lo aplica el servidor con `AuthPolicies`. Un `401` limpia la sesión y vuelve al login;
> una ruta sin rol suficiente muestra `NoAutorizado`.

---

## Verificación

| Comprobación | Comando | Resultado |
|---|---|---|
| Tipos | `npm run typecheck` | Correcto |
| Lint | `npm run lint` | Correcto |
| Build | `npm run build` | Correcto - 101 chunks JS, ~124 kB gzip iniciales (React + router + layout); gráficos (58 kB gzip) y calendario (32 kB gzip) en chunks aparte, sin llamadas a `console` |
| Pruebas | `npm run test` | 27 archivos / 220 pruebas en verde (Vitest + jsdom + Testing Library) |
| CI | `.github/workflows/ci.yml` | lint + typecheck + test + build + inventario del README del frontend y build + test + inventario del backend en cada PR |

---

## Limitaciones conocidas

El detalle y el plan de cada una están en [`docs/mejoras.md`](../docs/mejoras.md) y
[`odd/`](../odd/README.md). Las más visibles hoy:

- Las dependencias de gráficos (`chart.js` con `react-chartjs-2`) pesan 58 kB gzip y solo se
  descargan al abrir caja o reportes; el calendario agrega 32 kB gzip al entrar a turnos, agenda o
  recepción.

Garantías vigentes:

- La UI ya no consulta contraseñas: desde T0.5 no existe endpoint de lectura y el cambio de
  contraseña usa el flujo autenticado (`POST /api/auth/change-password`).
- La sesión es una cookie `HttpOnly`: el bundle no contiene API keys ni tokens.
- Un fallo de red o del API se muestra como notificación; el render de un módulo está protegido por
  `ErrorBoundary` y el bundle de producción no incluye `console.*`.

---

## Documentación relacionada

- [`docs/frontend.md`](../docs/frontend.md) — arquitectura, routing, capa de datos y build.
- [`docs/arquitectura.md`](../docs/arquitectura.md) — visión del sistema y decisiones.
- [`docs/mejoras.md`](../docs/mejoras.md) — 38 hallazgos priorizados.
- [`odd/etapas.md`](../odd/etapas.md) — trazabilidad hallazgo → etapa → tarea.
