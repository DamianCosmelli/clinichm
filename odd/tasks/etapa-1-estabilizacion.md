# Etapa 1 — Estabilización (Alto)

| Campo | Valor |
|---|---|
| Rama | `improve/etapa-1-alto` |
| Base | rama que contiene `odd/` |
| Severidad | Alto |
| Documentos fuente | [`docs/mejoras.md`](../../docs/mejoras.md) · [`ADR-001`](../../docs/adr/ADR-001-autenticacion-y-autorizacion.md) |
| Depende de | Etapa 0 |
| Estado | `cerrada` |

---

## Objetivo

Eliminar los defectos funcionales conocidos, dejar una línea base de pruebas verde y automatizada en
ambos módulos, y estabilizar el frontend (errores visibles, bundle razonable, sin consultas N+1).

---

## Criterio de salida

- [x] `dotnet test clinichm-api.sln` → **0 fallos** (incluye corregir las 5 pruebas rojas de la línea base).
- [x] `dotnet publish` no incluye `xunit`, `Moq` ni `Microsoft.NET.Test.Sdk` en `deps.json`.
- [x] `npm run test` → verde (18 archivos / 50 pruebas). No se acordó un umbral numérico de cobertura, así que el criterio se cumple como "suite en verde"; la cobertura medida no está configurada.
- [x] `npm run typecheck` (antes `npx tsc -b`) y `npm run lint` → sin errores.
- [x] `npm ls react` → **una sola** versión de React (19.1.0).
- [x] `npm run build` → entrada de ≈147 kB gzip (47 chunks); gráficos y calendario diferidos.
- [x] `.github/workflows/ci.yml` ejecuta build, test, lint, typecheck y build de ambos módulos en cada PR y push a `main`/`improve/**`. La protección de rama no aplica en GitHub Free (decisión del usuario, 2026-12-24).
- [x] Ningún `console.log/error/warn` en el bundle de producción (`0` ocurrencias de `console.` en `dist/assets/index-*.js`).
- [x] La pantalla de Usuarios emite **una** petición de auditorías, no una por usuario.

---

## Fallos conocidos de la línea base

Al iniciar la etapa, la suite tiene 5 fallos. **Esta etapa los elimina**; no se aceptan como
excepción al cerrar.

| Causa | Pruebas | Tarea |
|---|---|---|
| Ruta absoluta `C:\Clinichm-api\Mocks\Medicos_TestPlantilla.xlsx` | 2 | T1.3 |
| `NullReferenceException` en `MovimientoCajaService.GetByIdAsync` | 3 | T1.1 |

---

## Specs

### S1 — Sin `NullReferenceException` ni `sync-over-async` en producción

`GetByIdAsync` de caja devuelve 200 con `Notas = null` cuando el movimiento no tiene nota. No queda
ningún `.Result` ni `.Wait()` en rutas de producción.

### S2 — Importación con lista blanca y límites

`POST /api/ImportData/import/{modelo}` solo acepta los modelos declarados explícitamente. Rechaza
archivos por encima del límite de tamaño, filas por encima del límite y extensiones no permitidas.
El servicio se inyecta por DI y registra con `ILogger`.

### S3 — Proyecto de pruebas separado y portable

Las pruebas viven en un proyecto hermano (`clinichm-api.Tests/`), no dentro del proyecto API. Ningún
mock usa una ruta absoluta. El artefacto de producción no contiene el framework de pruebas.

### S4 — Línea base automatizada

Frontend con Vitest + React Testing Library cubriendo autenticación, guardas, cliente HTTP, mappers
y hooks de carga. CI ejecuta ambos módulos en cada PR.

### S5 — Errores visibles y tipados

`apiService` lanza un `ApiError` con `status`, `code` y `message`. Hay `ErrorBoundary` raíz y una
capa de notificación. No se usa `console.*` en producción.

### S6 — Bundle acotado y una sola copia de React

El bundle inicial pesa menos de 500 kB gzip. Existe una única versión de React en el árbol de
dependencias. Las rutas y los gráficos se cargan de forma diferida.

### S7 — Sin N+1 en la carga de auditorías

La pantalla de Usuarios resuelve las auditorías en una sola petición (endpoint por lote) o, como
paso intermedio, en paralelo con `Promise.all` y caché mientras la vista está montada.

---

## Tasks

- [x] **T1.1** — `NullReferenceException` y `sync-over-async` · S1 · M-BE-06 · `hecho` (2026-12-12, `improve/etapa-1-alto`)
- [x] **T1.2** — Importación con lista blanca y límites · S2 · M-BE-07, M-BE-15 · `hecho` (2026-12-12, `improve/etapa-1-alto`)
- [x] **T1.3** — Proyecto de pruebas separado y portable · S3 · M-BE-09, M-BE-20 · `hecho` (2026-12-12, `improve/etapa-1-alto`)
- [x] **T1.4** — Cobertura de frontend y CI · S4 · M-FE-01 · `hecho` (2026-12-12, `improve/etapa-1-alto`; cerrada el 2026-12-24: protección de rama no aplicable en GitHub Free)
- [x] **T1.5** — Errores visibles y tipados · S5 · M-FE-03 · `hecho` (2026-12-12, `improve/etapa-1-alto`)
- [x] **T1.6** — Bundle, code-splitting y deduplicación de React · S6 · M-FE-02, M-FE-12 · `hecho` (2026-12-12, `improve/etapa-1-alto`)
- [x] **T1.7** - Eliminar N+1 en auditorías · S7 · M-FE-04 · `hecho` (2026-12-14, `improve/etapa-1-alto`)

### T1.1 — `NullReferenceException` y `sync-over-async`

- **Spec:** S1 · **Hallazgo:** M-BE-06 · **Riesgo:** ítem 6 (la eliminación de `.Result` en rutas sin prueba no está cubierta)
- **Superficie:** `clinichm-api/Services/Implements/MovimientoCajaService.cs`, `clinichm-api/Controllers/CierreCajaController.cs`, `clinichm-api/Controllers/MovimientoCajaController.cs`, `clinichm-api/Controllers/StockController.cs`, `clinichm-api/Services/Implements/AgendaMedicaServices.cs`, `clinichm-api/Services/Implements/PagoDeComisionesService.cs`, `clinichm-api/Utils/NotFoundFilter.cs`, `clinichm-api/Tests/**`
- **Pasos:** reemplazar `GetAllAsync().Result.FirstOrDefault(...)!.Notas` por `await` y `?.Notas ?? string.Empty`; resolver las notas con una consulta `WHERE MovId IN (...)` en vez de traer la tabla; sustituir todos los `.Result`/`.Wait()` listados; habilitar `CA2007` o `AsyncFixer` como advertencia.
- **RED:** movimiento sin nota → 200 con `Notas = null`; las 3 pruebas que hoy fallan deben pasar.
- **Verificación:** `dotnet test Tests/Tests.csproj`
- **Hecho cuando:** 305/310 → 310/310 y no quedan `.Result` en producción.

### T1.2 — Importación con lista blanca y límites

- **Spec:** S2 · **Hallazgo:** M-BE-07, M-BE-15 · **Riesgo:** ítem 2 (seguridad) e ítem 1 (escritura masiva)
- **Superficie:** `clinichm-api/Services/Implements/ExcelServices.cs`, `clinichm-api/Controllers/ImportDataController.cs`, `clinichm-api/Extensions/ServiceCollectionExtensions.cs`, `clinichm-api/DTOs/**`, `clinichm-api/Tests/**`
- **Pasos:** reemplazar `Type.GetType`/`Activator.CreateInstance` libre por un diccionario explícito de modelos importables; `[RequestSizeLimit]` y límite de filas; validar extensión y MIME; inyectar `IExcelService` por constructor; envolver la importación en transacción con reporte por fila; cambiar `Console.WriteLine` por `ILogger`.
- **RED:** modelo no permitido → 400; archivo sobre el límite → 413; más filas que el límite → 400; import válido → 200 y filas persistidas.
- **Verificación:** `dotnet test Tests/Tests.csproj`
- **Hecho cuando:** no existe ningún camino de entrada que resuelva un tipo por nombre libre.

### T1.3 — Proyecto de pruebas separado y portable

- **Spec:** S3 · **Hallazgo:** M-BE-09, M-BE-20 · **Riesgo:** ítem 5 (entrega)
- **Superficie:** `clinichm-api/Tests/**` → `clinichm-api.Tests/**`, `clinichm-api/clinichm-api.csproj`, `clinichm-api/Tests/Tests.csproj`, `clinichm-api.sln`, `clinichm-api/Dockerfile`, `clinichm-api/Tests/ImportDataControllerTest.cs`, `clinichm-api/Tests/ExcelServicesTest.cs`
- **Pasos:** mover `Tests/` a `clinichm-api.Tests/` como hermano; quitar `xunit`, `Moq`, `Microsoft.NET.Test.Sdk` y `EF InMemory` de `clinichm-api.csproj`; eliminar `RUN rm -rf Tests` del `Dockerfile`; resolver los mocks con `Path.Combine(AppContext.BaseDirectory, "Mocks", ...)` y `<None CopyToOutputDirectory="PreserveNewest" />`; actualizar la `.sln`.
- **RED:** en una máquina sin `C:\Clinichm-api`, `dotnet test` falla antes del cambio y pasa después.
- **Verificación:** `dotnet test clinichm-api.sln` · `dotnet publish` e inspeccionar `deps.json`
- **Hecho cuando:** 310/310 en verde y el artefacto de producción no referencia xunit.

### T1.4 — Cobertura de frontend y CI

- **Spec:** S4 · **Hallazgo:** M-FE-01 · **Riesgo:** ítem 5 (entrega)
- **Superficie:** `clinichm-ui/package.json`, `clinichm-ui/vite.config.ts`, `clinichm-ui/src/**/*.test.tsx`, `.github/workflows/ci.yml` (nuevo)
- **Pasos:** cubrir `AuthProvider`, `PrivateRoute`, `apiService`, mappers y hooks de carga con `fetch` mockeado; agregar `npm run typecheck`; crear CI con dos jobs: backend (`dotnet build` + `dotnet test`) y frontend (`npm ci` + `lint` + `typecheck` + `test` + `build`).
- **RED:** una prueba que falla si `apiService` deja de enviar `credentials`; una guarda que falla si un rol no autorizado renderiza.
- **Verificación:** el workflow corre en verde sobre la rama de etapa.
- **Hecho cuando:** un PR con una prueba rota no puede fusionarse.
- **Cierre (2026-12-24):** la cuenta de GitHub está en el plan Free, que no ofrece protección de rama;
  por decisión del usuario esa condición no corresponde y se acepta el workflow en ejecución como
  cierre. La verificación de inventario de README se sumó en T3.1 y la cobertura vigente es de 27
  archivos / 220 pruebas.

### T1.5 — Errores visibles y tipados

- **Spec:** S5 · **Hallazgo:** M-FE-03 · **Riesgo:** ítem 3 (el contrato de `apiService` lo consumen los 28 servicios; el plan lo declaraba sin riesgo y la implementación lo cambió de "devuelve el `Response`" a "rechaza con `ApiError`")
- **Superficie:** `clinichm-ui/src/api/apiService.ts`, `clinichm-ui/src/api/ApiError.ts` (nuevo), `clinichm-ui/src/components/common/{ErrorBoundary,NotificationProvider}.tsx` (nuevos), `clinichm-ui/src/main.tsx`, `clinichm-ui/src/utils/{notification,logger}.ts`, `clinichm-ui/src/services/authService.ts`, `clinichm-ui/src/services/pacientesService.ts`, `clinichm-ui/eslint.config.js`, `clinichm-ui/vite.config.ts`, `clinichm-ui/src/**` (llamadas a `console`)
- **Pasos:** definir `ApiError` y lanzarlo desde `apiService`; `ErrorBoundary` raíz y por módulo con pantalla de recuperación; capa de notificación (toast) conectada a los errores; regla ESLint `no-console` con excepción en desarrollo; retirar los 203 `console.*` del bundle.
- **RED:** `apiService` lanza `ApiError` con `status`; un hijo que lanza renderiza el fallback; `npm run lint` falla si aparece un `console.log`.
- **Verificación:** `npm run test` · `npm run lint` · `npm run build` y `grep -c "console\." dist/assets/*.js` → 0
- **Hecho cuando:** un fallo de red produce un mensaje accionable, no una pantalla vacía.

### T1.6 — Bundle, code-splitting y deduplicación de React

- **Spec:** S6 · **Hallazgo:** M-FE-02, M-FE-12 · **Riesgo:** ítem 6 (deduplicar mal puede romper hooks sin que la prueba lo detecte) e ítem 5 (se retiraron dos dependencias)
- **Superficie:** `clinichm-ui/package.json`, `clinichm-ui/package-lock.json`, `clinichm-ui/vite.config.ts`, `clinichm-ui/src/App.tsx`, `clinichm-ui/src/main.tsx`, `clinichm-ui/src/components/**` (consumidores de Material Tailwind), `clinichm-ui/src/pages/Reportes/**`
- **Pasos:** resolver la incompatibilidad de `@material-tailwind/react@2.0.5` (peer `^16 || ^17 || ^18`) actualizando a una versión con soporte de React 19 o reemplazando los componentes usados; mientras tanto, `overrides` para forzar una sola copia de React. Agregar `manualChunks` para `react`, `charts` y `calendar`; `React.lazy` + `Suspense` por módulo; import dinámico de gráficos solo en reportes.
- **RED:** `npm ls react` con dos versiones antes y una después; prueba de que una ruta diferida renderiza su contenido.
- **Verificación:** `npm ls react` · `npm run build` (tamaño del chunk inicial) · `npm run test`
- **Hecho cuando:** una sola versión de React y chunk inicial < 500 kB gzip.

### T1.7 — Eliminar N+1 en auditorías

- **Spec:** S7 · **Hallazgo:** M-FE-04 · **Riesgo:** ítem 3 (se agregó una ruta pública nueva al contrato del API, y un cambio de forma en la respuesta afectaría a la pantalla de Usuarios)
- **Superficie:** `clinichm-ui/src/hooks/useCargarDatosUsuarios.ts`, `clinichm-ui/src/services/usuarioAuditService.ts`, `clinichm-api/Controllers/UsuarioAuditController.cs`, `clinichm-api/Services/IUsuarioAuditService.cs`, `clinichm-api/Services/Implements/UsuarioAuditServices.cs`, `clinichm-api/Repositories/IUsuarioAuditRepository.cs`, `clinichm-api/Repositories/UsuarioAuditRepository.cs`, `clinichm-api.Tests/**`, `clinichm-ui/src/**/*.test.tsx`
- **Pasos:** agregar `GET api/UsuarioAudit/sessions?userIds=1&userIds=2` que devuelva la última sesión de cada usuario en una llamada (`GROUP BY UsuarioId` + `MAX(Id)`); consumirlo desde el hook; mantener `GET api/UsuarioAudit/{id}` para el perfil.
- **RED:** hook con 50 usuarios mockeados emite una sola petición (contador de `fetch`).
- **Verificación:** `npm run test` · `npm run typecheck` · `npm run lint` · `dotnet build clinichm-api.sln -warnaserror` · `dotnet test clinichm-api.sln`
- **Hecho cuando:** el número de peticiones no depende de la cantidad de usuarios.

---

## Log

- **L1** — 2026-12-03, petición del usuario, verbatim:

  > manejemos las mejoras con metodologia ODD.
  > Prepara todos los documentos necesarios para comenzar en relacion a los documentos de mejoras creadas dividiendo por etapas segun su severidad.
  > - Actualiza los readme existentes en clinichm-api/ y clinic-ui/ segun corresponda.
  > - Trabaja con ramas diferentes, segun corresponda.

- **L2** — 2026-12-03: documento creado a partir de `docs/mejoras.md`. M-BE-20 y M-FE-12 se
  arrastraron desde Medio por dependencia (línea base verde y deduplicación de React).
- **L3** — 2026-12-03: la cobertura de frontend depende del andamiaje de T0.0 (Etapa 0). Si T0.0 no
  se completó, esta etapa no puede empezar por T1.4.

- **L4** - 2026-12-12, T1.1 en `improve/etapa-1-alto` (base `f3cb1fe`):
  - RED: `GetByIdAsync_MovementWithoutNote_ReturnsNullNotes` falla con `NullReferenceException` en
    `MovimientoCajaService.cs:85` (`FirstOrDefault(...)!.Notas`); las 3 pruebas de línea base del
    movimiento de caja fallan por la misma causa.
  - Cambios: `MovimientoCajaService` resuelve las notas con una sola consulta filtrada
    `WHERE MovId IN (...)` (`GetNotasByMovRelationAsync`) y usa `TryGetValue` en lugar de `!`;
    `PagoDeComisionesService.GetByIdCajaAsync` pasa a `async` con `FindAsync(p => CierreDeCajaId == id)`;
    `AgendaMedicaServices.TurnosAfectadosVerify` usa `await`; `StockController`,
    `CierreCajaController` y `MovimientoCajaController` exponen sus reportes como `async` y esperan
    el servicio; `NotFoundResultFilter` pasa a `IAsyncActionFilter` y lee el body con
    `ReadToEndAsync`. No queda `.Result` ni `.Wait()` en rutas de producción (solo `context.Result`
    de MVC).
  - Decisión: no se habilita `CA2007` (`ConfigureAwait`) porque marcaría cientos de avisos en una
    aplicación ASP.NET Core sin contexto de sincronización y rompería el criterio de build sin
    advertencias. La regla se sostiene por revisión y por el criterio de salida.
  - GREEN: suites afectadas 77/77; suite completa **335/337**, y las 2 fallas restantes son exactamente
    las de ruta absoluta de Excel que cierra T1.3. Las 3 fallas por NRE de línea base ya no existen.
  - Verificación independiente: no disponible en esta sesión (el subagente agotó su límite de uso); la
    verificación fue inline.
- **L5** - 2026-12-12, T1.2 en `improve/etapa-1-alto`:
  - RED: no existía ninguna prueba del endpoint; el camino `Type.GetType`-libre resolvía
    `Usuario` (escritura de `PasswordHash` arbitrario) y no había límite de tamaño ni de filas.
  - Cambios: `Services/Import/ImportModelCatalog` con 13 modelos explícitos (sin `Usuario` ni
    tablas transaccionales/de auditoría); `ImportLimits` (5 MB de archivo, 6 MB de request, 5000
    filas); `ImportValidationException` con código HTTP; `ExcelServices` usa el catálogo, valida
    extensión `.xlsx` y MIME, limita filas, escribe con `DbContext.Add` y registra con
    `ILogger<ExcelServices>` (sin `Console.WriteLine`); `ObtenerModelo` y la resolución de
    `Set<T>()` por reflexión se eliminaron.
  - DI (M-BE-15): `ImportDataController`, `CierreCajaController` y `MovimientoCajaController`
    reciben `IExcelService` por constructor; se retiraron los `new ExcelServices(_context)` y el
    `AppDbContext` muerto.
  - Decisión: no se envuelve la carga en una transacción global. Cada fila conserva su propio
    `SaveChanges` (transacción atómica por fila) porque el reporte por fila es parte del contrato
    del endpoint; una transacción única convertiría cualquier fila inválida en el fallo de todo el
    archivo.
  - Tests: `ImportDataControllerTest` cubre import válido (2 filas persistidas), modelo fuera de la
    lista blanca (`Usuario` → 400, sin escrituras), archivo sobre el límite (413), extensión no
    admitida (400), MIME no admitido (400), exceso de filas (400) y plantilla de modelo no permitido
    (400). Se reemplazó la prueba que dependía de la ruta absoluta por una que construye el Excel en
    memoria; la ruta absoluta sigue viva en `ExcelServicesTest` hasta T1.3.
  - GREEN: suite completa **342/343**; la única falla es la de ruta absoluta de Excel que cierra T1.3.
  - Verificación independiente: pendiente de intento en esta etapa (el subagente había agotado su
    límite de uso en la sesión anterior).
- **L6** - 2026-12-12, T1.3 en `improve/etapa-1-alto` (commit `b37221b`):
  - RED: en esta máquina no existe `C:\Clinichm-api`, así que
    `ExcelServicesTest.CargarMasivoExcel_ArchivoValido_CargaDatosCorrectamente` fallaba al abrir el
    fixture. Además el artefacto publicaba xunit y el `Dockerfile` dependía de `RUN rm -rf Tests`.
  - Cambios: `Tests/` y `Mocks/` pasan a `clinichm-api.Tests/` como proyecto hermano (mismo GUID
    en la `.sln`); `clinichm-api.csproj` pierde `xunit`, `Moq`, `Microsoft.NET.Test.Sdk`,
    `Mvc.Testing` y `EF InMemory`, junto con el grupo de exclusión de `Tests` que ya no aplica.
    Sin xunit en la API, `Models/MovimientoCaja.cs` perdió sus `using` de `Xunit.Sdk` y
    `DocumentFormat.OpenXml.Drawing` (código de prueba filtrado al proyecto de producción).
    `Program.cs` deja de ramificar por `Database:Provider`: el paquete InMemory ya no existe en la
    API y `ApiFactory` reemplaza el registro del `DbContext`; sin cadena de conexión no hay
    proveedor que configurar y el arranque falla en lugar de continuar sin esquema. Fixtures se copian
    al output (`None Update="Mocks\**\*"`) y la prueba los abre con
    `Path.Combine(AppContext.BaseDirectory, ...)`. Se quitó `RUN rm -rf Tests` del `Dockerfile` y
    se agregó `clinichm-api.Tests/.gitignore`.
  - Decisión: el `FormFile` de `ExcelServicesTest` ahora incluye la cabecera `Content-Type`. El
    doble anterior no tenía `Headers` y `IFormFile.ContentType` lanzaba `NullReferenceException`;
    el parser de multipart siempre entrega la cabecera, así que la prueba estaba construyendo un
    objeto imposible en producción.
  - GREEN: `dotnet build clinichm-api.sln` 0 advertencias / 0 errores; suite completa **356/356**
    (integración 33/33). `dotnet publish` publicado a un directorio temporal: 0 archivos xunit, moq
    o testhost, 0 fixtures de `Mocks` y `deps.json` sin `xunit` ni `Microsoft.NET.Test.Sdk`.
  - Criterios de salida de la etapa ya cerrados: 0 fallos y artefacto sin dependencias de prueba.
- **L7** - 2026-12-12, T1.4 en `improve/etapa-1-alto`:
  - RED: `npm run typecheck` no existía (`npm error Missing script: "typecheck"`) y no había
    `.github/workflows/`. La cobertura previa era de 6 archivos / 13 pruebas: autenticación,
    guardas y cliente HTTP, sin mappers ni hooks de carga.
  - Cambios: `package.json` gana `typecheck` (`tsc -b --pretty false`); se agrega
    `.github/workflows/ci.yml` con dos jobs (backend: `dotnet build -warnaserror` + `dotnet test`
    sobre `clinichm-api.sln`; frontend: `npm ci` + `lint` + `typecheck` + `test` +
    `build`) disparado en `pull_request` y en push a `main`/`improve/**`.
  - Cobertura nueva: `mapTurnoToEvento` (ventana de 30 min, copia de `turnosDuplicados` y
    precedencia de `estado`: confirmado → reprogramado → cancelado → no encontrado),
    `mapAgendaToEvento` (conserva el rango real de la agenda) y `mapRecepcionToEvento` (piso 1 vs
    resto, precedencia de `motivoConsulta`), más `useCargarDatosMedicos` (una petición por
    servicio con `Promise.all` y estado vacío, sin excepción, cuando una falla).
  - GREEN local, con los mismos comandos del workflow: `npm run typecheck` 0 errores;
    `npm run test` **10 archivos / 23 pruebas**; `npm run lint` 0 errores; `npm run build`
    correcto; `npm ci --dry-run` sincronizado; `dotnet build clinichm-api.sln -c Release
    -warnaserror` 0 advertencias y `dotnet test clinichm-api.sln -c Release` **356/356**.
  - Pendiente de mantenedor: activar la protección de rama en GitHub exigiendo el check de CI. Sin
    eso el workflow corre pero no impide fusionar un PR con una prueba rota, que es la condición de
    "hecho" de la tarea. Por eso la tarea queda `parcial`.
- **L8** - 2026-12-12, T1.5 en `improve/etapa-1-alto` (dos work units):
  - RED: las pruebas de `apiService` escritas contra el cliente viejo fallan (3 de 4: la promesa
    resuelve en vez de rechazar y `isApiError` es falso). `npm run lint` no tenía la regla
    `no-console`; el bundle de producción contenía 196 `console.*` propios.
  - Work unit A (`792eb73`): `ApiError` con `status`/`code`/`message`/`details`;
    `apiService` rechaza ante cualquier respuesta no 2xx, conserva el flujo del 401 (sin toast) y
    publica `app:notify` en el resto; `skipErrorNotification` para rechazos que el llamador trata
    como resultado normal; `NotificationProvider` y `ErrorBoundary` (pantalla de recuperación con
    reintento) montados en `main.tsx`; `authService` traduce el rechazo a su contrato
    (`login`/`fetchCurrentUser` → `null`, `changePassword` → `false`); `buscarPacientePorDNI`
    devuelve `null` en 404 sin notificar.
  - Work unit B: los 196 `console.*` de 89 archivos pasan por `utils/logger.ts`
    (`logError`/`logWarn`/`logInfo`, rama `import.meta.env.DEV`); regla ESLint `no-console`
    con excepción solo en `logger.ts`; `esbuild.drop: ['console']` en `vite.config.ts` para
    borrar también los avisos de React y React Router.
  - GREEN: `npm run typecheck` 0 errores; `npm run test` **15 archivos / 42 pruebas**;
    `npm run lint` 0 errores; `npm run build` correcto y `console.` en
    `dist/assets/index-*.js` = **0** (eran 44 de dependencias antes del `drop`); backend sin
    cambios, 356/356.
  - Hallazgo durante la verificación: `esbuild.drop` también se aplicaba a la transformación de
    Vitest y borraba el `console.error` que las pruebas espían (2 fallos). Se acotó a
    `command === 'build'` en `vite.config.ts`; con eso pruebas y bundle quedan en verde a la vez.
  - Riesgo real mayor que el planificado: el contrato de `apiService` lo consumen los 28 servicios
    (ítem 3). Se revisaron los dos llamadores que leían el `Response` (`authService` y
    `pacientesService`); el resto de las guardas `if (!response.ok)` quedan muertas y se anotan
    como limpieza mecánica en M-FE-03.
- **L9** - 2026-12-12, T1.6 en `improve/etapa-1-alto`:
  - RED: `npm ls react` mostraba dos copias (19.1.0 + 18.3.1 anidada en
    `@material-tailwind/react@2.0.5`) y el build producía un único chunk de 3,15 MB (784 kB gzip)
    con todo el calendario y los gráficos en la primera carga.
  - Decisión: en vez de forzar `overrides` de React 19 sobre una librería que declara React 18
    (riesgo de romper hooks sin que ninguna prueba lo vea), se retiró `@material-tailwind/react`.
    Solo se usaban 5 símbolos en 6 archivos: `Card`, `Typography`, `Tooltip` y `Checkbox` se
    reimplementaron en `components/common/ui` con Tailwind (con pruebas de render, tooltip por
    `aria-describedby` y checkbox etiquetado), y `ThemeProvider` salió de `main.tsx`. Se
    eliminó también `src/tailwind.config.ts`, que solo existía para envolver esa librería y no
    estaba referenciado por `@config` en CSS (Tailwind 4 no lo lee).
  - Se retiró además `recharts`: declarado en `package.json` y sin un solo import.
  - Code-splitting: `React.lazy` + `Suspense` para las 43 pantallas (`Login` y las guardas
    quedan estáticas) y `manualChunks` para `vendor-react`, `vendor-router`, `vendor-charts`,
    `vendor-calendar`, `vendor-forms` y `vendor`.
  - GREEN: `npm ls react` → **una sola** copia (19.1.0); `npm run build` → **47 chunks**, entrada
    de 63,86 kB (18,88 kB gzip) que importa solo `vendor-react` (58,68) + `vendor` (64,88) +
    `vendor-router` (4,59) = **≈147 kB gzip** + 15 kB de CSS; `vendor-charts` (209 kB gzip) y
    `vendor-calendar` (73 kB gzip) son diferidos; `npm run test` **16 archivos / 46 pruebas**;
    `npm run typecheck` y `npm run lint` en 0.
  - Incidente durante la sesión: un comando de PowerShell resolvió `package.json` contra el
    directorio del proceso en vez del `clinichm-ui` y creó un `C:\ProjectDevs\clinichm\package.json`
    vacío que rompía la carga de `vite.config.ts`. Se borró (nunca estuvo versionado) y el build
    volvió a verde; el resto del árbol quedó intacto.

- **L10** — 2026-12-14, T1.7 en `improve/etapa-1-alto`:
  - RED frontend: `usuarioAuditService.test.ts` pedía `ObtenerSesionesPorLote` (inexistente) y
    `useCargarDatosUsuarios.test.tsx` (50 usuarios) fallaba con el mock del módulo; 3 pruebas rojas.
    RED backend: `dotnet build` con `CS1061` por los métodos nuevos del servicio y del controlador.
  - Decisión: `GET /api/UsuarioAudit/sessions` devuelve la **última** sesión de cada usuario, que es
    lo que la tabla de Usuarios muestra (fecha de la última sesión y filtro por estado). El historial
    de cinco sesiones sigue en `GET /api/UsuarioAudit/{id}` para el perfil. Se evita traer toda la
    tabla de auditorías o inventar un rango de fechas: el filtro es por ids y el agrupado ocurre en
    la base (`GROUP BY UsuarioId` + `MAX(Id)`), en dos consultas por petición.
  - Aprendizaje: `?userIds=1,2,3` **no** enlaza a `int[]` en ASP.NET Core 8 (responde 400 "The value
    '1,2,3' is not valid"); la query reiterada `userIds=1&userIds=2` sí enlaza y es la que arma el
    cliente. Queda cubierto por la prueba de integración.
  - Incidente en la prueba: el login escribe su propia auditoría, así que los ids explícitos del
    seed chocaban con la generación del proveedor InMemory (`An item with the same key has already
    been added. Key: 1`). El seed usa usuarios 101–103 sin ids explícitos y la prueba lee el `MAX(Id)`
    esperado de la base.
  - GREEN: backend **365/365** (antes 356; +3 servicio, +3 controlador, +3 integración) con
    `dotnet build -warnaserror` en 0; frontend **18 archivos / 50 pruebas** (antes 16/46),
    `npm run typecheck` y `npm run lint` en 0, `npm run build` OK.
  - Native review: el runtime sigue sin ser elegible para review con recibo inmutable
    (`gentle-ai review assess` → `risk: high`, reason `unassessable`), así que no se inició review
    de T1.7. Desactivar RDD (`gentle-ai review mode disable --scope clone`) es decisión del
    mantenedor; se deja registrado para no simular una revisión que no ocurrió.
- **L11** - 2026-12-24, cierre de T1.4/M-FE-01 en `improve/cierre-mbe03-mfe01`:
  - Decisión del usuario, verbatim: "Si, realiza eso. Dado que no hay en produccion una instancia de la aplicacion no es aplicable la tarea Ejecutar el migrador contra la base real. Por otro lado, dado que la cuenta de github, es free, no puede realizarse la protección de rama, asi que esa tarea no corresponde".
  - Estado: T1.4 y M-FE-01 pasan a `hecho`. `.github/workflows/ci.yml` sigue ejecutando backend y frontend (con inventario de README) en cada PR y push a `main`/`improve/**`; la protección de rama no se configura porque GitHub Free no la ofrece.
  - Verificación vigente: `docs/mejoras.md`, `odd/etapas.md` y este documento sincronizados; cobertura de frontend 27 archivos / 220 pruebas; backend 442/442.
  - La etapa queda `cerrada`.