# Etapa 3 — Pulido y endurecimiento continuo (Bajo)

| Campo | Valor |
|---|---|
| Rama | `improve/etapa-3-bajo` |
| Base | `improve/etapa-2-medio` (`22be18e`) |
| Severidad | Bajo |
| Documentos fuente | [`docs/mejoras.md`](../../docs/mejoras.md) |
| Depende de | Etapas 0, 1 y 2 (cerradas) |
| Estrategia de entrega | `ask-on-risk` (por defecto; previsión ~1.200 líneas autoradas) |
| Verificación | Backend: `dotnet build clinichm-api.sln -c Release --nologo -warnaserror` · `dotnet test clinichm-api.sln -c Release --nologo` · Frontend: `npm run lint` · `npm run typecheck` · `npm run test` · `npm run build` |
| Estado | `cerrada` |

---

## Objetivo

Cerrar la deuda de documentación, consistencia y presentación que no bloquea la operación pero
degrada la experiencia y el mantenimiento. Ningún ítem de esta etapa introduce riesgo funcional
relevante.

---

## Criterio de salida

- [x] El inventario de controladores, endpoints y pruebas de cada README coincide con el código.
- [x] CI falla si cambia el inventario de controladores sin actualizar la tabla del README.
- [x] `grep -rn "usario\|EncrytionSettings" clinichm-api` → 0 coincidencias.
- [x] Los mensajes de error de usuario están en español neutro y son consistentes.
- [x] MySQL no publica `3306` fuera de la red de compose; no se desactiva `sql_mode`.
- [x] `grep -rn "ClearCachedData" clinichm-api` → 0 coincidencias.
- [x] `logo-chm.png` servido en WebP/AVIF y por debajo de 100 kB.
- [x] Existen `LoadingState`, `EmptyState` y `ErrorState` reutilizados por los módulos principales.

---

## Fallos conocidos de la línea base

Ninguno.

---

## Specs

### S1 — Documentación verificada por CI

Los README de `clinichm-api/` y `clinichm-ui/` describen el estado real: cantidad de controladores,
endpoints, pruebas y módulos. Una verificación automática falla si el inventario cambia sin que la
documentación lo refleje.

### S2 — Nombres y mensajes consistentes

No quedan typos en nombres de archivo, clase ni mensajes de usuario. Los identificadores de código
permanecen en inglés; los mensajes visibles, en español neutro.

### S3 — Superficie de infraestructura mínima

MySQL no se publica fuera de la red de compose. No se desactiva `sql_mode` ni se usa
`mysql_native_password` sin motivo documentado.

### S4 — Zona horaria sin estado global

No se limpia la caché global de `TimeZoneInfo`. El manejo de fechas usa `DateTimeOffset`/`TimeProvider`
con la zona explícita y `DateTime.UtcNow` en persistencia.

### S5 — Assets optimizados

Las imágenes grandes se sirven en formato moderno, con `srcset` cuando corresponde, y las que no
entran en el bundle se mueven a `public/`.

### S6 — Estados de UI homogéneos

Carga, vacío y error usan componentes comunes; ningún hook inventa su propio indicador.

---

## Tasks

- [x] **T3.1** — READMEs verificados y control de inventario en CI · S1 · M-BE-21 · inline · `hecho` (`136ff40`)
- [x] **T3.2** — Nombres y mensajes consistentes · S2 · M-BE-22 · inline · `hecho` (`5bd4c17`)
- [x] **T3.3** — Superficie de infraestructura mínima · S3 · M-BE-23 · inline · `hecho` (`ec0baea`, `1710503`)
- [x] **T3.4** — Zona horaria sin estado global · S4 · M-BE-24 · inline · `hecho` (`c55c8c4`, `f91a1d8`)
- [x] **T3.5** — Assets optimizados · S5 · M-FE-13 · inline · `hecho` (`fef73c0`)
- [x] **T3.6** — Estados de carga, vacío y error · S6 · M-FE-14 · inline · `hecho` (`80ef815`)

### T3.1 — READMEs verificados y control de inventario en CI

- **Spec:** S1 · **Hallazgo:** M-BE-21 · **Ruta:** inline · **Riesgo:** ítem 5 (CI)
- **Superficie:** `clinichm-api/README.md`, `clinichm-ui/README.md`, `README.md`, `docs/README.md`,
  `clinichm-api/Scripts/**`, `clinichm-ui/Scripts/**`, `.github/workflows/ci.yml`, `odd/etapas.md`,
  `docs/mejoras.md`
- **Pasos:** agregar un script de verificación de inventario en cada proyecto (`clinichm-api`:
  controladores, rutas de la tabla de endpoints, servicios, repositorios, modelos, DTOs, archivos y
  casos de prueba; `clinichm-ui`: páginas, componentes, hooks, modelos, archivos y casos de prueba)
  y ejecutarlo en CI. Corregir el drift detectado en los README (DTOs, tabla de endpoints, conteo de
  pruebas de integración, ubicación del proyecto de pruebas).
- **RED:** el script falla ante la documentación actual desactualizada (fila de endpoint sin
  controlador, conteos distintos) y ante un controlador nuevo sin documentar.
- **Verificación:** ejecutar ambos scripts en verde · CI.
- **Hecho cuando:** la documentación no puede quedar desactualizada sin que CI lo detecte.

### T3.2 — Nombres y mensajes consistentes

- **Spec:** S2 · **Hallazgo:** M-BE-22 · **Ruta:** inline · **Riesgo:** ninguno
- **Superficie:** `clinichm-api/Services/Implements/UsuarioServices.cs`,
  `clinichm-api/Repositories/UsuarioAuditRepository.cs`, `clinichm-api/Controllers/**`,
  `clinichm-api/Services/Implements/**`, `docs/backend.md`
- **Pasos:** corregir `"Error al agregar un usario"` y mensajes equivalentes (`usurio`,
  `esoecialidad`, concordancia de `"La fecha del cierre es obligatorias."`, etc.); unificar el
  registro de mensajes de usuario en español neutro y actualizar las pruebas que fijen mensajes.
- **RED:** `grep -rn "usario\|EncrytionSettings\|usurio\|esoecialidad"` → 0 y pruebas de mensajes
  visibles en verde.
- **Verificación:** `dotnet test clinichm-api.sln` · los `grep` del criterio de salida.
- **Hecho cuando:** no quedan typos en nombres ni en mensajes visibles.

### T3.3 — Superficie de infraestructura mínima

- **Spec:** S3 · **Hallazgo:** M-BE-23 · **Ruta:** inline · **Riesgo:** ítems 5 (entorno) y 2 (seguridad)
- **Superficie:** `clinichm-api/docker-compose.yml`, `.devcontainer/docker-compose.yml`,
  `clinichm-api/README.md`, `docs/backend.md`, `docs/arquitectura.md`, `docs/README.md`
- **Pasos:** dejar de publicar `3306:3306`; quitar `--sql_mode=""` y
  `--default-authentication-plugin=mysql_native_password` del `command`; documentar el acceso por la
  red interna de compose (los clientes del host usan `docker compose exec` o un override local no
  versionado) y que `sql_mode` queda en el valor por defecto de MySQL 8.
- **RED:** `docker compose config` no publica el puerto de base de datos y el `command` no desactiva
  `sql_mode` ni fija un plugin de autenticación.
- **Verificación:** `docker compose config` · si hay imagen disponible, `docker compose up` y
  comprobar conectividad interna y no externa.
- **Hecho cuando:** la base de datos no es alcanzable desde fuera de compose.

### T3.4 — Zona horaria sin estado global

- **Spec:** S4 · **Hallazgo:** M-BE-24 · **Ruta:** inline · **Riesgo:** ítem 1 (los timestamps
  persistidos dependen de la zona; el cambio debe ser observablemente neutro)
- **Superficie:** `clinichm-api/Program.cs`, `clinichm-api/Utils/ArgentinaTime.cs`,
  `clinichm-api/Repositories/**`, `clinichm-api/Services/Implements/**`,
  `clinichm-api/DTOs/UsuarioAuditDTO.cs`, `clinichm-api.Tests/**`, `docs/backend.md`,
  `docs/arquitectura.md`
- **Pasos:** eliminar `TimeZoneInfo.ClearCachedData()` y la resolución implícita de zona del
  proceso; registrar `TimeProvider.System` en DI; usar `TimeProvider` con la zona Argentina
  explícita para "hoy"/"ahora" de negocio y preservar los valores persistidos
  (`FechaDePago`, `HoraIngreso`, etc.) sin cambios; dejar `DateTime.UtcNow` donde ya se usa UTC
  (auditoría).
- **RED:** una prueba con `TimeProvider` fijo produce el mismo resultado que antes del cambio
  (incluido el cruce de medianoche UTC vs. Argentina).
- **Verificación:** `dotnet test clinichm-api.sln` + comparación de valores persistidos antes/después.
- **Hecho cuando:** no se modifica estado global del proceso y los valores persistidos no cambian.

### T3.5 — Assets optimizados

- **Spec:** S5 · **Hallazgo:** M-FE-13 · **Ruta:** inline · **Riesgo:** ninguno
- **Superficie:** `clinichm-ui/src/assets/logo-chm.png`, `clinichm-ui/src/assets/**`,
  `clinichm-ui/public/**`, `clinichm-ui/index.html`, `clinichm-ui/src/**/*.test.ts`,
  `clinichm-ui/README.md`, `docs/frontend.md`
- **Pasos:** convertir el logo de 626 kB a WebP por debajo de 100 kB en `public/logo-chm.webp`;
  corregir `index.html` (`rel="icon"`, `type="image/webp"`, ruta `/logo-chm.webp`); eliminar el PNG
  obsoleto de `src/assets/`; añadir prueba que fije formato, tamaño y referencia; revisar el resto
  de assets grandes.
- **RED:** una prueba verifica que el favicon servido es WebP, pesa menos de 100 kB y el PNG de
  626 kB ya no existe.
- **Verificación:** `npm run build` (tamaño) · revisión visual del favicon.
- **Hecho cuando:** el logo pesa menos de 100 kB y se ve correctamente en las pantallas que lo usan.

### T3.6 — Estados de carga, vacío y error

- **Spec:** S6 · **Hallazgo:** M-FE-14 · **Ruta:** inline · **Riesgo:** ninguno
- **Superficie:** `clinichm-ui/src/components/common/**`, `clinichm-ui/src/hooks/**`,
  `clinichm-ui/src/pages/**`, `clinichm-ui/README.md`, `docs/frontend.md`
- **Pasos:** crear `LoadingState`, `EmptyState` y `ErrorState` comunes; crear el hook `useAsync`
  con `loading`/`error`/`retry`; migrar los módulos principales (`Usuarios`, `Empleados`,
  `EditarUsuario`, `EditarPaciente` y `Loading` de página) y sus hooks para que ningún hook
  mantenga un indicador propio.
- **RED:** pruebas de los tres componentes y de `useAsync` (carga, éxito, error, reintento).
- **Verificación:** `npm run test` · `npm run build`.
- **Hecho cuando:** los módulos principales comparten los mismos componentes de estado.

---

## Log

- **L1** — 2026-12-03, petición del usuario, verbatim:

  > manejemos las mejoras con metodologia ODD.
  > Prepara todos los documentos necesarios para comenzar en relacion a los documentos de mejoras creadas dividiendo por etapas segun su severidad.
  > - Actualiza los readme existentes en clinichm-api/ y clinic-ui/ segun corresponda.
  > - Trabaja con ramas diferentes, segun corresponda.

- **L2** — 2026-12-03: T3.1 queda `parcial` porque los README se actualizaron en la misma sesión que
  creó este plan; el residual es la verificación automática en CI.

- **L3** — 2026-12-23, petición del usuario, verbatim:

  > ejecuta la etapa 3

  La rama `improve/etapa-3-bajo` se alineó con `improve/etapa-2-medio` (`22be18e`) y el documento
  pasa a `en curso`. Previsión de entrega: ~1.200 líneas autoradas; estrategia `ask-on-risk`.

- **L4** — 2026-12-23: T3.1 `hecho` (`136ff40`).
  - RED: ambos scripts fallaron contra la documentación previa (DTOs 26 vs 28; integración
    33/33 vs 53/53; `Tests/` descrito como anidado; fila fantasma `/api/Cobros`; inventario UI
    ausente).
  - GREEN: `clinichm-api/Scripts/verify-readme-inventory.ps1` → `26 controllers, 27 services,
    9 repositories, 30 models, 28 DbSets, 28 DTOs, 71 test files / 428 cases (53 integration)`;
    `clinichm-ui/Scripts/verify-readme-inventory.ps1 -VitestReport` → `57 pages, 75 components,
    23 hooks, 28 models, 24 test files / 210 cases`.
  - Deriva: en copia temporal, un `CobrosController` sin documentar y una página extra hacen
    fallar el script correspondiente (exit 1).
  - CI: pasos `Verify README inventory` en los jobs backend y frontend; el frontend genera
    `vitest-report.json` y el script lo consume.

- **L5** — 2026-12-23: T3.2 `hecho` (`5bd4c17`).
  - RED: `CierreCajaControllerTests.GetReporteCierreCentral_ConFechaDefault_DeberiaDevolverBadRequest`
    falló con `Actual: La fecha del cierre es obligatorias.`
  - GREEN: seis mensajes corregidos (`UsuarioServices`, `UsuarioAuditRepository`,
    `CierreCajaController`, `MedicoTratamientoService`, `DolarService`, `UsuarioAuditServices`);
    prueba dirigida 1/1; `dotnet build -c Release -warnaserror` con 0 advertencias y 0 errores;
    `dotnet test` 429/429; `git grep -E "usario|usurio|esoecialidad|EncrytionSettings|delk|cotizacion dolar" -- clinichm-api` → 0.
  - Conteos actualizados a 429 casos en README, `docs/README.md`, `docs/arquitectura.md` y
    `docs/backend.md`; script de inventario backend en verde (`71 test files / 429 cases`).

- **L6** — 2026-12-23: T3.3 `hecho` (`ec0baea`, prueba `1710503`).
  - RED/GREEN de configuración: ambos compose dejan de publicar MySQL (`3306:3306`) y el `command`
    queda en `--lower_case_table_names=1`; defaults `sql_mode` y `caching_sha2_password` intactos.
  - Verificador independiente (ítems 2 y 5): **S3 cumplido**, sin bloqueos; conectividad externa
    al MySQL del compose aislado no fue posible y la interna sí; documentación coincide.
  - Prueba de regresión `ComposeInfrastructureTests` (2 casos); `dotnet test` 437/437.

- **L7** — 2026-12-23: T3.4 implementado (`c55c8c4`), verificación independiente pendiente.
  - `Utils/ArgentinaTime.cs` (`Now`/`Today` con `TimeProvider` + `America/Argentina/Buenos_Aires`);
    `Program.cs` registra `TimeProvider.System` y elimina `ClearCachedData`/`localTimeZone`; `TimeProvider?`
    opcional en `CierreCajaRepository`, `MovimientoCajaRepository`, `PacienteRepository`, `TurnoRepository`,
    `PacienteServices` y `ExcelServices`; `DateTime.Now`/`Today` de negocio reemplazados; `DateTime.UtcNow`
    de auditoría conservado.
  - Pruebas nuevas: `ArgentinaTimeTests` (4) y `ConfigurationLayoutTests` (2); `dotnet build -c Release
    -warnaserror` con 0 advertencias; `dotnet test` 437/437; `git grep -n "ClearCachedData"` → 0.
  - Verificador independiente (ítem 1): el primer intento terminó sin veredicto con el error de límite
    de uso (`Free usage limit reached...`); se relanzó una sola vez. Sin veredicto todavía: T3.4 no se
    declara `hecho` ni se marca `M-BE-24` como `hecho` hasta tenerlo.

- **L8** — 2026-12-23: T3.5 `hecho` (`fef73c0`).
  - RED: `src/assets.test.ts` falló porque `public/logo-chm.webp` no existía; GREEN 1/1.
  - `public/logo-chm.webp` (44.872 bytes, 1054×1492) reemplaza `src/assets/logo-chm.png` (626 kB);
    `index.html` usa `rel="icon" type="image/webp" href="/logo-chm.webp"`.
  - `npm run lint` y `npm run typecheck` OK; Vitest 25 archivos / 211 pruebas; `npm run build` OK
    (`dist/logo-chm.webp` 44.872 bytes); inventario UI en verde (`25 files / 211 tests`).

- **L9** — 2026-12-23: T3.6 `hecho` (`80ef815`).
  - RED: las pruebas de `LoadingState`/`EmptyState`/`ErrorState` y `useAsync` fallaban por módulos
    inexistentes; GREEN 9/9.
  - `LoadingState`, `EmptyState`, `ErrorState` en `components/common/` y `hooks/useAsync.ts`;
    `Usuarios`, `Empleados`, `EditarUsuario`, `EditarPaciente`, `PerfilPaciente`,
    `useCargarDatosUsuarios` y `useCargarPaciente` migrados; `pages/common/Loading.tsx` envuelve
    `LoadingState`.
  - `npm run lint` OK (sin advertencias); `npm run typecheck` OK; Vitest 27 archivos / 220 pruebas;
    `npm run build` OK; inventario UI en verde (`27 test files`, `220` casos declarados).

- **L10** — 2026-12-24: verificación independiente de T3.4 y cierre de la etapa.
  - Reintento del verificador (ítem 1, baseline `1710503`, candidato `c55c8c4`): **S4 cumplido**, sin
    bloqueos. Evidencia: build `-warnaserror` 0 advertencias/0 errores; `dotnet test` 437/437;
    `ClearCachedData`, `DateTime.Now/Today` y `TimeZoneInfo.Local` → 0; `TimeProvider` inyectado en
    los seis consumidores y constructores previos con `TimeProvider.System`; sondas de medianoche
    Argentina (sin zona: `23:30`/`23:59:59`/`00:00`/`00:30`) iguales a la línea base.
  - Sondas durables añadidas como `clinichm-api.Tests/ArgentinaTimeBoundaryTests.cs` (9 casos);
    commit `f91a1d8` con conteos actualizados (`74` archivos / `446` casos, `57` integración).
  - Verificación final: backend `dotnet build -c Release -warnaserror` 0/0; `dotnet test` **446/446**;
    inventario backend OK. Frontend `npm run lint` y `npm run typecheck` OK; Vitest **27 archivos /
    220 pruebas**; `npm run build` OK; inventario UI con reporte JSON OK (`27 files / 220 cases`).
  - `docs/mejoras.md`: M-BE-23, M-BE-24, M-FE-13 y M-FE-14 en `hecho`; `odd/etapas.md` y este
    documento en `cerrada`. Push, PR y merge quedan a decisión del usuario; el informe nativo de
    revisión no es operativo en este entorno (assess devuelve `unassessable`).
