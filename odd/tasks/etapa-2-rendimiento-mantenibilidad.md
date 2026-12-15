# Etapa 2 — Rendimiento y mantenibilidad (Medio)

| Campo | Valor |
|---|---|
| Rama | `improve/etapa-2-medio` (+ sub-ramas `-be` / `-fe` si el paralelismo lo justifica) |
| Base | rama que contiene `odd/` |
| Severidad | Medio |
| Documentos fuente | [`docs/mejoras.md`](../../docs/mejoras.md) · [`ADR-001`](../../docs/adr/ADR-001-autenticacion-y-autorizacion.md) |
| Depende de | Etapas 0 y 1 |
| Estado | `en curso` |

---

## Objetivo

Poner techo al crecimiento de los listados y del bundle, cerrar las fugas de información interna,
reducir la duplicación del cliente HTTP y descomponer los componentes que hoy concentran la lógica.

Esta es la primera etapa que **no** es bloqueante para la seguridad y admite paralelismo entre
backend y frontend.

---

## Criterio de salida

- [ ] Los listados grandes aceptan `page`/`pageSize` y devuelven `{ items, total }`.
- [x] No queda ningún `.Result` ni `.Wait()` en el código de producción.
- [x] Una respuesta 500 no incluye `ex.Message` ni `InnerException`; incluye un `traceId`.
- [x] `POST /api/auth/login` responde 429 al superar el límite de intentos.
- [ ] CORS no usa `*` en ningún entorno; si la UI y el API comparten origen, el middleware se elimina.
- [ ] `GET /api/health` devuelve un objeto JSON, no un string serializado.
- [ ] Swagger permite iniciar sesión y probar un endpoint protegido.
- [ ] La aplicación arranca desde cualquier `cwd`.
- [ ] `npm run build` no aumenta de tamaño respecto del cierre de la Etapa 1.
- [ ] Los cinco componentes más grandes delegan su lógica en hooks y quedan por debajo de 400 líneas.

---

## Fallos conocidos de la línea base

Ninguno: la Etapa 1 dejó la suite en verde. Cualquier fallo es una regresión.

---

## Specs

### S1 — Listados paginados y proyectados

`GetAllAsync` deja de materializar la tabla completa en los recursos que crecen sin techo
(`Pacientes`, `Turnos`, `MovimientosCaja`, `AuditStock`). Cada listado acepta `page`, `pageSize` y
filtros del servidor, y proyecta a DTO en la consulta.

### S2 — Escrituras atómicas

`Repository<T>` no ejecuta `SaveChanges` por operación. Los flujos que tocan más de un repositorio
(cobro + movimiento + auditoría) se confirman o revierten como un conjunto.

### S3 — Errores sin detalle interno

Una respuesta 500 devuelve `{ code, message, traceId }`. El detalle vive solo en el log, correlacionado
por `traceId`.

### S4 — Login con límite de intentos

`POST /api/auth/login` limita por IP y por usuario. Al exceder, responde 429 (y 423 si se habilita el
bloqueo temporal).

### S5 — Origen acotado

No existe `AllowedOrigins: ["*"]`. Tras el despliegue same-origin de la Etapa 0, la UI y el API
comparten origen y CORS deja de ser necesario; si se conserva para consumidores externos, usa una
lista explícita con `AllowCredentials`.

### S6 — Salud y documentación coherentes

`/api/health` devuelve un objeto. Swagger declara el esquema de sesión vigente (cookie) y permite
probar endpoints protegidos.

### S7 — Configuración estándar

La aplicación no depende de `Directory.GetCurrentDirectory() + "/conf"` ni de `Sources.Clear()`.
`conf/` se reduce a configuración de dominio (`AuthRole.json` ya no existe) y el resto usa
`appsettings.{Environment}.json` en el content root.

### S8 — Un cliente HTTP tipado

Existe una función `request<T>(path, options)` que centraliza headers, parseo, `ApiError`,
`AbortSignal` y manejo de 401/403. Los 28 servicios quedan como declaraciones de endpoints.

### S9 — Una librería por problema

Una sola librería de gráficos y una sola de fechas.

### S10 — Componentes descompuestos

Los componentes de 400–700 líneas extraen su lógica a hooks y separan contenedor de presentación.

---

## Tasks

- [ ] **T2.1** — Paginación y proyección de listados · S1 · M-BE-10 · `pendiente`
- [x] **T2.2** - Unidad de trabajo y transacciones · S2 · M-BE-11 · `hecho` (2026-12-15)
- [x] **T2.3** - Errores 500 sin detalle interno · S3 · M-BE-12 · `hecho` (`9338a75`, 2026-12-14)
- [x] **T2.4** — Rate limiting en login · S4 · M-BE-13 · `hecho` (cerrado en T0.8; el pendiente opcional es el bloqueo persistente `423`)
- [ ] **T2.5** — CORS acotado o eliminado · S5 · M-BE-14 · `pendiente` (producción ya lista orígenes explícitos; falta retirar el `*` de desarrollo)
- [ ] **T2.6** — Health check y Swagger coherentes · S6 · M-BE-17, M-BE-18 · `pendiente`
- [ ] **T2.7** — Configuración estándar · S7 · M-BE-19 · `pendiente`
- [ ] **T2.8** — Cliente HTTP tipado · S8 · M-FE-07 · `pendiente`
- [ ] **T2.9** — Deduplicar librerías · S9 · M-FE-10 · `pendiente`
- [ ] **T2.10** — Descomponer componentes monolíticos · S10 · M-FE-11 · `pendiente`

### T2.1 — Paginación y proyección de listados

- **Spec:** S1 · **Hallazgo:** M-BE-10 · **Riesgo:** ítem 3 (contrato de listados consumido por la UI)
- **Superficie:** `clinichm-api/Repositories/Repository.cs`, `clinichm-api/Repositories/*.cs`, `clinichm-api/Controllers/**`, `clinichm-api/DTOs/**`, `clinichm-ui/src/services/**`, `clinichm-ui/src/hooks/**`
- **Pasos:** agregar `PagedResult<T>` (`items`, `total`, `page`, `pageSize`); filtros y `Skip`/`Take` en la consulta; `Select` a DTO para no traer columnas innecesarias; adaptar los consumidores del frontend en el mismo slice para no romper la pantalla.
- **RED:** `GET api/Pacientes?page=2&pageSize=10` devuelve 10 ítems y el `total` correcto; sin parámetros, mantiene el contrato anterior durante una release.
- **Verificación:** `dotnet test clinichm-api.sln` · `npm run test` · `npm run build`
- **Hecho cuando:** ningún listado de tabla grande materializa la tabla completa.

### T2.2 — Unidad de trabajo y transacciones

- **Spec:** S2 · **Hallazgo:** M-BE-11 · **Riesgo:** ítem 1 (datos) e ítem 4 (concurrencia)
- **Superficie:** `clinichm-api/Repositories/Repository.cs`, `clinichm-api/Repositories/*.cs`, `clinichm-api/Services/Implements/**`, `clinichm-api/Data/AppDbContext.cs`
- **Pasos:** quitar `SaveChangesAsync` de `AddAsync`/`UpdateAsync`/`DeleteAsync`; exponer `SaveChangesAsync` en el contexto o en una unidad de trabajo; envolver los flujos compuestos en `IDbContextTransaction`.
- **RED:** si el segundo repositorio falla, el primero no persiste (prueba con contexto en memoria y fallo simulado).
- **Verificación:** `dotnet test clinichm-api.sln`
- **Hecho cuando:** no existe escritura parcial en un flujo de dos o más repositorios.
- **Resultado (2026-12-15):** `AddAsync`, `UpdateAsync` y `DeleteAsync` ya no confirman: solo marcan
  la entidad. `IRepository<T>` expone `SaveAsync` (confirma todo lo pendiente del request en un viaje)
  y `BeginTransactionAsync` (transacción sobre el contexto compartido por todos los repositorios del
  request; devuelve `null` si el proveedor no soporta transacciones, que es el caso del InMemory de
  las pruebas). Los 79 puntos de escritura de los servicios ahora confirman explícitamente.
- **Flujos compuestos:** `CobrosServices.ProcesarCobro`,
  `CierreCajaRepository.ProcesarCierreDiarioAsync` y `AgendaMedicaServices.UpdateAsync`/`DeleteAsync`
  abren una transacción y confirman al final. En el cierre se pasó de seis confirmaciones sueltas a
  dos dentro de una transacción, y la lista estática de comisiones -compartida entre requests- pasó a
  ser local. La agenda médica quedaba a medias en los dos sentidos: un cambio podía dejar turnos
  afectados huérfanos si fallaba el guardado de la agenda, y un borrado podía dejar la agenda
  eliminada si fallaba el registro de sus turnos afectados.
- **Pruebas:** `clinichm-api.Tests/Repositories/RepositorySaveTests.cs` (6: las tres escrituras no
  se ven desde otro contexto hasta `SaveAsync`, `SaveAsync` confirma todo junto, y una transacción
  sin confirmar sobre SQLite deja la base como estaba), `CierreCajaAtomicityTests.cs` (3: si falla el
  marcado de movimientos no queda el cierre ni el movimiento marcado; camino feliz; dos sucursales
  seguidas conservan sus propias comisiones), `CobrosAtomicityTests.cs` (2: si falla la segunda
  escritura no queda ningún movimiento; camino feliz) y `AgendaMedicaAtomicityTests.cs` (3: si falla
  el guardado de la agenda no queda el turno afectado; si falla el registro de turnos afectados no se
  borra la agenda; camino feliz).
- **Proveedor de pruebas:** se agregó `Microsoft.EntityFrameworkCore.Sqlite` (solo al proyecto de
  pruebas) porque el InMemory lanza `InvalidOperationException` al abrir una transacción, así que
  sin un proveedor relacional la reversión no se puede probar.
- **Hallazgo de verificación:** el build incremental ocultaba un `CS8602` en
  `RepositorySaveTests.cs` que sí rompe `dotnet build -t:Rebuild -warnaserror` y por tanto el CI. Se
  corrigió y la verificación de la etapa pasa a usar `-t:Rebuild` para no repetir el engaño.

### T2.3 — Errores 500 sin detalle interno

- **Spec:** S3 · **Hallazgo:** M-BE-12 · **Riesgo:** ítem 2 (seguridad)
- **Superficie:** `clinichm-api/Middleware/ExceptionMiddleware.cs`, `clinichm-api/Utils/NotFoundFilter.cs`, `clinichm-api/Utils/BadRequestFilter.cs`
- **Pasos:** responder `{ code, message, traceId }`; registrar el detalle en Serilog con el mismo `traceId`; eliminar la duplicación de normalización entre middleware y filtros.
- **RED:** una excepción de servicio no expone el mensaje interno en la respuesta.
- **Verificación:** `dotnet test clinichm-api.sln`
- **Hecho cuando:** ninguna respuesta contiene nombres de tabla, columnas ni mensajes de MySQL.
- **Resultado (2026-12-14):** `ExceptionMiddleware` responde `{ code, message, traceId }` con
  `INTERNAL_ERROR` / `UNAUTHORIZED` y el `TraceIdentifier` del request, que también viaja al log. El
  `401` dejó de devolver `unauthorizedEx.Message`. `NotFoundResultFilter` y `BadRequestResultFilter`
  quedaron sin cambios: ya devolvían mensajes de cara al usuario y no exponían detalle del motor. La
  unificación de los cuatro formatos de error no entra en esta tarea; queda anotada en el Log como
  trabajo de T2.1, cuando el contrato de listados obligue a tocar los consumidores.
- **Hallazgo del verificador:** `ExcelServices.cs:151` devolvía
  `ex.InnerException?.Message ?? ex.Message` dentro del `200` de `POST /api/import/import/{modelo}`,
  así que una clave duplicada entregaba al cliente el mensaje de MySqlConnector con nombres de tabla
  y columna. Era anterior a esta tarea, pero incumplía su `Hecho cuando`. Se sustituyó por un motivo
  estable y el detalle pasó a `_logger.LogWarning(ex, ...)`.
- **Pruebas:** `clinichm-api.Tests/Middleware/ExceptionMiddlewareTests.cs` (4 casos: 500 sin detalle,
  500 con `InnerException` sin fuga y con exactamente tres propiedades, 401 sin eco del mensaje, y
  correlación `traceId` cuerpo↔log) y
  `ExcelServicesTest.CargarMasivoExcel_ErrorDeGuardado_NoDevuelveElMensajeDelMotor`.
  `ExceptionMiddlewareTests` vive en la colección `serilog-global` con `DisableParallelization`:
  reemplaza `Log.Logger` y no puede correr junto a las pruebas de integración, que arrancan la API.

### T2.4 — Rate limiting en login

- **Spec:** S4 · **Hallazgo:** M-BE-13 · **Riesgo:** ítem 2 (seguridad)
- **Superficie:** `clinichm-api/Program.cs`, `clinichm-api/Controllers/AuthController.cs`
- **Pasos:** `AddRateLimiter` con política fija por IP y por usuario; 5 intentos/minuto; 429 al exceder; auditoría de intentos fallidos en `UsuarioAudit`; bloqueo temporal opcional con `FailedLoginCount`/`LockoutEnd`.
- **RED:** seis intentos seguidos → el sexto devuelve 429.
- **Verificación:** `dotnet test clinichm-api.sln`
- **Hecho cuando:** la fuerza bruta deja de ser ilimitada.

### T2.5 — CORS acotado o eliminado

- **Spec:** S5 · **Hallazgo:** M-BE-14 · **Riesgo:** ítem 2 (seguridad)
- **Superficie:** `clinichm-api/Program.cs`, `clinichm-api/conf/appsettings.Development.json`, `clinichm-api/conf/appsettings.Production.json`
- **Pasos:** eliminar `AllowedOrigins: ["*"]`; si tras T0.3 no hay consumidores externos, retirar `UseCors`; en caso contrario, listar orígenes explícitos con `AllowCredentials`.
- **RED:** un origen no listado no recibe cabeceras CORS.
- **Verificación:** `dotnet test clinichm-api.sln` · prueba manual desde un origen distinto.
- **Hecho cuando:** ningún entorno usa comodín.

### T2.6 — Health check y Swagger coherentes

- **Spec:** S6 · **Hallazgo:** M-BE-17, M-BE-18 · **Riesgo:** ninguno
- **Superficie:** `clinichm-api/Controllers/HealthCheckController.cs`, `clinichm-api/Program.cs`
- **Pasos:** devolver `StatusCode(code, response)` con el objeto anónimo, sin serializar a string; declarar en Swagger el esquema de cookie (`ApiKey` en cookie o `OpenApiSecurityScheme` tipo `ApiKey` con `In = Cookie`) y el endpoint de login.
- **RED:** `GET /api/health` deserializa a un objeto con `status` y chequeos; Swagger muestra el esquema.
- **Verificación:** `dotnet test clinichm-api.sln` · abrir `/swagger` y ejecutar login + endpoint protegido.
- **Hecho cuando:** el contrato de salud es un objeto y Swagger permite probar un endpoint autenticado.

### T2.7 — Configuración estándar

- **Spec:** S7 · **Hallazgo:** M-BE-19 · **Riesgo:** ítem 5 (entorno)
- **Superficie:** `clinichm-api/Program.cs`, `clinichm-api/conf/**`, `clinichm-api/clinichm-api.csproj`, `clinichm-api/README.md`
- **Pasos:** quitar `Sources.Clear()` y el base path fijo; mover `conf/appsettings*.json` a la raíz del proyecto; conservar solo configuración de dominio; verificar `UserSecrets` en desarrollo.
- **RED:** `dotnet run` desde un directorio distinto del proyecto arranca y lee la configuración.
- **Verificación:** `dotnet test clinichm-api.sln` · arranque desde dos `cwd` distintos.
- **Hecho cuando:** el arranque no depende del directorio de trabajo.

### T2.8 — Cliente HTTP tipado

- **Spec:** S8 · **Hallazgo:** M-FE-07 · **Riesgo:** ninguno
- **Superficie:** `clinichm-ui/src/api/apiService.ts`, `clinichm-ui/src/services/**`, `clinichm-ui/src/api/endpoints.ts`
- **Pasos:** implementar `request<T>(path, options)` con headers, parseo, `ApiError`, `AbortSignal` y manejo de 401/403; migrar los 28 servicios de forma incremental; unificar el contrato de error (`loginUsuario` ya no devuelve `''`, `cambiarPassUsuario` ya no devuelve `boolean`).
- **RED:** una prueba por servicio migrado que verifica que un 404 lanza `ApiError` con `status`.
- **Verificación:** `npm run test` · `npx tsc -b` · `npm run lint`
- **Hecho cuando:** no queda ningún `try/catch + if (!res.ok) throw` repetido.

### T2.9 — Deduplicar librerías

- **Spec:** S9 · **Hallazgo:** M-FE-10 · **Riesgo:** ninguno
- **Superficie:** `clinichm-ui/package.json`, `clinichm-ui/src/pages/Reportes/**`, `clinichm-ui/src/utils/**`
- **Pasos:** elegir una librería de gráficos (Recharts o Chart.js) y una de fechas (`date-fns` o `dayjs`); migrar de forma incremental; medir el bundle antes y después.
- **RED:** `npm ls` sin duplicados; el build no aumenta.
- **Verificación:** `npm run test` · `npm run build`
- **Hecho cuando:** no hay dos librerías para el mismo problema.

### T2.10 — Descomponer componentes monolíticos

- **Spec:** S10 · **Hallazgo:** M-FE-11 · **Riesgo:** ninguno
- **Superficie:** `clinichm-ui/src/components/Caja/ContenedorDatosCaja.tsx`, `clinichm-ui/src/components/Turnos/FormularioNuevoTurno.tsx`, `clinichm-ui/src/components/Turnos/TurnosPorEstado.tsx`, `clinichm-ui/src/pages/Caja.tsx`, `clinichm-ui/src/components/Recepcion/FormularioRecepcion.tsx`
- **Pasos:** extraer lógica a hooks (`useCaja`, `useFormularioTurno`); separar contenedor de presentación; reducir `useEffect` encadenados; cubrir el comportamiento extraído con pruebas antes de mover.
- **RED:** una prueba del hook extraído que falla antes de la extracción.
- **Verificación:** `npm run test` · `npx tsc -b` · `npm run lint`
- **Hecho cuando:** los cinco archivos quedan por debajo de 400 líneas sin cambio de comportamiento observable.

---

## Log

- **L1** — 2026-12-03, petición del usuario, verbatim:

  > manejemos las mejoras con metodologia ODD.
  > Prepara todos los documentos necesarios para comenzar en relacion a los documentos de mejoras creadas dividiendo por etapas segun su severidad.
  > - Actualiza los readme existentes en clinichm-api/ y clinic-ui/ segun corresponda.
  > - Trabaja con ramas diferentes, segun corresponda.

- **L2** — 2026-12-03: documento creado a partir de `docs/mejoras.md`. M-BE-15 y M-BE-16 se
  resolvieron antes, en T1.2 y T0.6 respectivamente, porque su código desaparece en esas tareas.
- **L3** — 2026-12-03: M-BE-14 queda mayormente resuelto por el despliegue same-origin de T0.3; esta
  etapa solo retira el comodín y el middleware si ya no son necesarios.

- **L4** — 2026-12-14, arranque de la etapa en `improve/etapa-2-medio`:
  - La rama apuntaba a `897ecd2` (38 commits atrás, sin trabajo propio). Se alineó con
    `improve/etapa-1-alto` por fast-forward, sin perder nada.
  - **Dos tareas ya estaban resueltas antes de empezar.** M-BE-13 (rate limiting) se cerró en la
    suite de aceptación de T0.8: `Utils/LoginAttemptLimiter.cs`, `429` en `AuthController.Login` y
    `tests/Integration/LoginRateLimitTests.cs`. M-BE-14 (CORS) está resuelto en producción
    (`appsettings.Production.json` lista cinco orígenes explícitos) y sigue abierto en desarrollo
    (`appsettings.Development.json` usa `["*"]`). T2.4 pasa a `hecho` y T2.5 se reduce a retirar el
    comodín de desarrollo.
  - T2.3 RED: `ExceptionMiddlewareTests` con 2 casos en rojo (el cuerpo 500 traía `ex.Message` e
    `InnerException`, y el 401 devolvía el mensaje de la excepción).
  - T2.3 GREEN: `ExceptionMiddleware` responde `{ code, message, traceId }`; el detalle queda en
    Serilog correlacionado por el mismo `TraceIdentifier`. Backend **370/370** con
    `dotnet build -warnaserror` en 0.
  - El verificador independiente (riesgo ítem 2) dio S3 por cumplido pero marcó que el `Hecho cuando`
    seguía roto por una ruta anterior a la tarea: `ExcelServices.cs:151` metía el mensaje de
    MySqlConnector en el `200` de la importación masiva. Se corrigió en el mismo lote, con prueba que
    falla contra el código anterior. También señaló un hueco de cobertura (los tests no fijaban el
    conjunto exacto de propiedades ni el caso con `InnerException`); se agregaron ambos.
  - La prueba que captura el log escribe el `Log.Logger` estático, así que la clase pasó a la colección
    `serilog-global` con `DisableParallelization`: las pruebas de integración arrancan la API y lo
    reconfiguran. Sin eso fallaba solo en la suite completa, nunca aislada.
  - Se dejó `NotFoundResultFilter` y `BadRequestResultFilter` sin tocar: no exponen detalle del
    motor y su formato ya es el que el frontend normaliza. Unificar los cuatro formatos se hace en
    T2.1, que es donde hay que abrir el contrato de todas formas.
  - Inexactitudes documentales que marcó el verificador y se corrigieron: la ruta de la cobertura en
    `docs/mejoras.md` y la afirmación de que el 401 devuelve `code`/`traceId` (el 401 de login sigue
    devolviendo `{ message }`; el del middleware solo aplica a `UnauthorizedAccessException`, que hoy
    nadie lanza).
  - Native review: sigue inoperante en este runtime (`review assess` → `risk: high`, reason
    `unassessable`), así que el lote se cerró con el verificador independiente del riesgo ítem 2 y
    sin recibo. Desactivar RDD (`gentle-ai review mode disable --scope clone`) sigue siendo decisión
    del mantenedor.
  - El lote quedó en **`9338a75`**. La matriz y el criterio de salida de la etapa reflejan el estado
    real: el `.Result`/`.Wait()` que el criterio prohíbe ya no existe en producción (los cuatro
    aciertos del grep son `executedContext.Result` de MVC, no llamadas bloqueantes).

- **L5** — 2026-12-15, T2.2 (unidad de trabajo y transacciones):
  - Arrancó la comprobación y apareció la primera restricción dura: **el proveedor InMemory lanza
    `InvalidOperationException` al abrir una transacción**. Sin un proveedor relacional, "revertir"
    no se puede probar. Se agregó `Microsoft.EntityFrameworkCore.Sqlite` solo al proyecto de pruebas
    y una base SQLite en memoria (`tests/Support/SqliteTestDatabase.cs`) para los tres casos de
    atomicidad; el resto de la suite sigue en InMemory.
  - RED: el cierre de caja dejaba el cierre creado aunque fallara el marcado de movimientos, y el
    cobro dejaba el movimiento creado si fallaba el segundo guardado. Ambos fallos se reprodujeron
    con un contexto que revienta en el guardado N.
  - GREEN: `Repository<T>` dejó de confirmar por operación; 79 puntos de escritura en 20 servicios
    pasan a confirmar explícitamente, y los flujos compuestos abren transacción. Backend **381/381**
    con `dotnet build -warnaserror` en 0.
  - Ronda de corrección tras el verificador independiente (dos blockers reales):
    1. `RepositorySaveTests.cs:153` desreferenciaba `IDbContextTransaction?`. El build **incremental**
       no reemitía el warning; con `-t:Rebuild -warnaserror` sale `CS8602` y rompe el CI. Desde aquí
       la verificación de la etapa usa `-t:Rebuild`, no el build incremental.
    2. `AgendaMedicaServices` seguía con escritura parcial en dos direcciones: `UpdateAsync` confirmaba
       los turnos afectados antes de la agenda, y `DeleteAsync` borraba la agenda antes de registrar
       los afectados. Es un flujo de dos repositorios, así que el `Hecho cuando` de S2 no se cumplía.
       Ambos métodos abren transacción y confirman al final.
  - RED de la corrección: contra `HEAD` completo (copia en `git archive`, no solo el archivo de
    servicio) los tres casos de `AgendaMedicaAtomicityTests` fallan. Hubo un falso arranque: reemplazar
    solo el servicio no reproduce el RED porque `Repository<T>` del árbol ya no guarda por operación;
    el estado pre-cambio tiene que ser el árbol completo.
  - Trampa de proveedor documentada: `AppDbContext.ConfigureConventions` aplica un convertidor global
    de strings, así que `"Delete_UpdateDate"` se persiste como `"Delete_Updatedate"`. La prueba de
    camino feliz afirma el valor persistido y lo explica.
  - GREEN final: backend **384/384**, `dotnet build -t:Rebuild -warnaserror` en 0.
  - `BeginTransactionAsync` devuelve `null` cuando el proveedor no es relacional. Es deliberado: el
    InMemory de las pruebas ignora la transacción en lugar de reventar, y MySQL es siempre
    relacional. Está documentado en la interfaz para que nadie lo lea como una degradación silenciosa.
  - Bug de concurrencia encontrado de paso: `CierreCajaRepository` guardaba las comisiones en una
    **lista estática** que se vaciaba en cada cierre. Dos cierres simultáneos se pisaban las
    comisiones. Pasó a lista local. No tiene prueba determinista: el entrelazado depende del
    planificador; queda como prueba de caracterización la de dos sucursales seguidas.
