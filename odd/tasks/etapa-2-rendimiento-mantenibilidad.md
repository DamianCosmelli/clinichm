# Etapa 2 — Rendimiento y mantenibilidad (Medio)

| Campo | Valor |
|---|---|
| Rama | `improve/etapa-2-medio` (+ sub-ramas `-be` / `-fe` si el paralelismo lo justifica) |
| Base | rama que contiene `odd/` |
| Severidad | Medio |
| Documentos fuente | [`docs/mejoras.md`](../../docs/mejoras.md) · [`ADR-001`](../../docs/adr/ADR-001-autenticacion-y-autorizacion.md) |
| Depende de | Etapas 0 y 1 |
| Estado | `cerrada` |

---

## Objetivo

Poner techo al crecimiento de los listados y del bundle, cerrar las fugas de información interna,
reducir la duplicación del cliente HTTP y descomponer los componentes que hoy concentran la lógica.

Esta es la primera etapa que **no** es bloqueante para la seguridad y admite paralelismo entre
backend y frontend.

---

## Criterio de salida

- [x] Los listados grandes aceptan `page`/`pageSize` y devuelven `{ items, total }`.
- [x] No queda ningún `.Result` ni `.Wait()` en el código de producción.
- [x] Una respuesta 500 no incluye `ex.Message` ni `InnerException`; incluye un `traceId`.
- [x] `POST /api/auth/login` responde 429 al superar el límite de intentos.
- [x] CORS no usa `*` en ningún entorno; se conserva con orígenes explícitos por entorno y `AllowCredentials` (variante de S5 para consumidores externos; el proxy same-origin no depende de CORS).
- [x] `GET /api/health` devuelve un objeto JSON, no un string serializado.
- [x] Swagger permite iniciar sesión y probar un endpoint protegido.
- [x] La aplicación arranca desde cualquier `cwd`.
- [x] `npm run build` no aumenta de tamaño respecto del cierre de la Etapa 1.
- [x] Los cinco componentes más grandes delegan su lógica en hooks y quedan por debajo de 400 líneas.

---

## Fallos conocidos de la línea base

Ninguno: la Etapa 1 dejó la suite en verde. Cualquier fallo es una regresión.

---

## Specs

### S1 — Listados paginados y proyectados

Los listados de `Pacientes`, `Turnos`, `MovimientosCaja` y `AuditStock` paginan siempre: aceptan
`page` y `pageSize`, ordenan de forma determinista en el servidor y devuelven
`{ items, total, page, pageSize }`. No existe la variante que devuelve la tabla completa.

Los filtros que hoy resuelve el cliente se mueven al servidor: búsqueda de texto en `Pacientes`;
mes, tipo, medio de pago y sucursal en `MovimientosCaja`.

Los consumidores que necesitan el universo completo usan un endpoint de agregación propio que
devuelve los totales ya calculados, en vez de pedir todas las filas y agrupar en el navegador.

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

- [x] **T2.1** — Paginación y proyección de listados · S1 · M-BE-10 · `hecho` (2026-12-16; `33e977b` Pacientes, `f8a3937` MovimientoCaja, `df28311` Turnos y AuditStock, `d17be0e` correcciones del verificador; detalle en L7–L10)
- [x] **T2.2** - Unidad de trabajo y transacciones · S2 · M-BE-11 · `hecho` (2026-12-15)
- [x] **T2.3** - Errores 500 sin detalle interno · S3 · M-BE-12 · `hecho` (`9338a75`, 2026-12-14)
- [x] **T2.4** — Rate limiting en login · S4 · M-BE-13 · `hecho` (cerrado en T0.8; el pendiente opcional es el bloqueo persistente `423`)
- [x] **T2.5** - CORS acotado o eliminado · S5 · M-BE-14 · `hecho` (2026-12-16; lista explícita con `AllowCredentials` y rechazo de `*` al arrancar; detalle en L11)
- [x] **T2.6** - Health check y Swagger coherentes · S6 · M-BE-17, M-BE-18 · `hecho` (2026-12-16; health como objeto JSON y esquema `cookieAuth` en Swagger; detalle en L12)
- [x] **T2.7** — Configuración estándar · S7 · M-BE-19 · `hecho` (2026-12-17; `bc83179` configuración estándar y `c77cb46` probes del verificador; detalle en L13)
- [x] **T2.8** — Cliente HTTP tipado · S8 · M-FE-07 · `hecho` (2026-12-17; inline; detalle en L14)
- [x] **T2.9** — Deduplicar librerías · S9 · M-FE-10 · `hecho` (2026-12-18; inline; `b1f8987`; detalle en L15)
- [x] **T2.10** — Descomponer componentes monolíticos · S10 · M-FE-11 · `hecho` (2026-12-18; delegado en paralelo; `e09dc45`; detalle en L16)

### T2.1 — Paginación y proyección de listados

- **Spec:** S1 · **Hallazgo:** M-BE-10 · **Riesgo:** ítem 3 (contrato de listados consumido por la UI)
- **Superficie:** `clinichm-api/Repositories/Repository.cs`, `clinichm-api/Repositories/*.cs`, `clinichm-api/Controllers/**`, `clinichm-api/DTOs/**`, `clinichm-ui/src/services/**`, `clinichm-ui/src/hooks/**`
- **Pasos:** agregar `PagedResult<T>` (`items`, `total`, `page`, `pageSize`); orden determinista y `Skip`/`Take` en la consulta; `AsNoTracking`; filtros al servidor; adaptar los consumidores del frontend en el mismo slice para no romper la pantalla; endpoint de agregación para el reporte de estadística etaria y captación.
- **RED:** `GET api/Pacientes?page=2&pageSize=10` devuelve 10 ítems y el `total` correcto; un usuario de la página 2 no desaparece al buscar por texto; el reporte de estadística devuelve los mismos totales que el cálculo anterior sobre el universo.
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
- **Superficie:** `clinichm-ui/src/components/Caja/ContenedorDatosCaja.tsx`, `clinichm-ui/src/components/Turnos/FormularioNuevoTurno.tsx`, `clinichm-ui/src/pages/Reportes/Turnos/TurnosPorEstado.tsx`, `clinichm-ui/src/pages/Caja.tsx`, `clinichm-ui/src/components/Recepcion/FormularioRecepcion.tsx`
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

- **L6** — 2026-12-15, decisión del usuario para T2.1, verbatim (respuesta a la pregunta sobre el
  reporte de estadística etaria y captación, que agrupa sobre todos los pacientes):

  > Endpoint de agregación propio

  Alcance de la decisión: `GET api/Pacientes`, `api/Turnos`, `api/MovimientoCaja` y `api/AuditStock`
  paginan siempre y ponen techo en el servidor; **no** conservan el array completo cuando no se envían
  parámetros, que era la salida que proponía el RED original de S1. Los filtros que hoy hace el
  cliente se mueven al servidor. El reporte deja de pedir el universo y consume un endpoint de
  agregación que devuelve los totales ya calculados. S1 se reescribió con este alcance.

- **L7** — 2026-12-15, T2.1, primer corte: `Pacientes`.
  - Base compartida: `PagedResult<T>` (`items`, `total`, `page`, `pageSize`), `Pagination.Normalize`
    (25 por defecto, techo 100, valores absurdos caen al default en vez de romper el listado) y
    `Repository<T>.GetPagedAsync`, que exige un orden explícito y usa `AsNoTracking`. El orden es
    parámetro obligatorio, no opcional: sin `ORDER BY` el motor puede devolver filas distintas en
    cada página y el total deja de cuadrar.
  - `GET api/Pacientes` pagina siempre y acepta `search`. La búsqueda viaja al servidor porque
    filtrar en el cliente solo encuentra coincidencias dentro de la página visible: el usuario
    buscaría un paciente que existe y la pantalla diría que no está.
  - Orden `Id` descendente. Reproduce lo que la pantalla mostraba (la lista llegaba en orden de
    inserción y el cliente la invertía con `.reverse()`) y es determinista, que es lo que el paginado
    necesita. Ordenar por apellido habría sido más lindo y también un cambio no pedido.
  - `GET api/Pacientes/estadisticas` reemplaza la descarga del universo que hacía el reporte de
    captación. El medio de publicidad se agrupa en el motor con `GROUP BY`; los rangos de edad se
    calculan sobre la única columna que se lee (`FechaNac`), porque la aritmética de fechas no se
    traduce igual en todos los proveedores y el de pruebas no es el de producción.
  - Frontend: `obtenerPacientes` devuelve la página, `Pacientes.tsx` pagina contra el servidor con
    búsqueda demorada 350 ms (y vuelve a la página 1 al buscar) y `EstadisticaEtariaCaptacion.tsx`
    consume los totales ya calculados en vez de agrupar en el navegador.
  - Aviso de proceso, sin maquillaje: el RED de este corte **no se pudo observar compilando**, porque
    los tipos nuevos (`PagedResult`, `PacienteEstadisticasDTO`) no existen en el árbol previo y la
    prueba no compila contra él. La prueba de la agregación afirma los mismos conteos por rango y por
    medio que hacía el cálculo del cliente, así que funciona como caracterización del comportamiento
    anterior; no es un RED observado y así queda anotado.
  - GREEN: backend **393/393** (384 + 9 de `PacientePaginationTests`), `typecheck` del frontend en 0 y
    18 archivos de prueba en verde.

- **L8** — 2026-12-15, T2.1, segundo corte: `MovimientoCaja`.
  - `GET api/MovimientoCaja` pagina siempre y acepta los filtros que el panel resolvía en el
    navegador: `tipoMovimiento` (sin distinguir mayúsculas), `medioPago`, `sucursal`, `mes` (1–12)
    e `idCierreCaja`. Orden por `FechaHora` descendente y después `Id`, que es lo que mostraba la
    tabla después de ordenarla en el cliente.
  - `GET api/MovimientoCaja/resumen` devuelve los totales del panel para el filtro vigente:
    totales por medio de pago, ingresos totales y la serie de montos. La regla de signos se
    conservó tal cual: Retiro y Vuelto restan con valor absoluto; Efectivo Dólar (2) y Sin Cargo (6)
    no suman a los ingresos.
  - Decisión deliberada: la suma de signos se hace en memoria sobre una proyección de tres columnas
    (`IdMedioPago`, `TipoMovimiento`, `Monto`) y no con `GROUP BY` más `Math.Abs` en SQL. Evita
    depender de cómo cada proveedor traduce el valor absoluto y la comparación de textos, y el
    volumen que viaja desde la base deja de ser la fila completa más la segunda consulta de notas.
  - `GET api/MovimientoCaja/cierre/{idCierreCaja}` reemplaza a `fetchMovimientosCaja()` en
    `useCargarCierreCaja`: el cierre necesita todos sus movimientos para calcular totales, y ese
    conjunto está acotado por clave, no por un listado creciente. Paginarlo habría truncado la suma
    del cierre en silencio.
  - Frontend: `fetchMovimientosCaja` devuelve la página, `fetchResumenCaja` los totales,
    `useCargarDatosCaja` recibe filtro y página, `Caja.tsx` agrega paginador y `Cobro.tsx` pide la
    página más reciente de cobros (25) para su panel de "Últimos movimientos".
  - Hallazgo que NO se corrige en este corte: la opción por defecto del selector de mes está
    etiquetada "Este mes" (`este-mes`) pero su filtro trata el valor como "sin filtro" y muestra
    todos los meses, tanto en movimientos como en cierres. Se conservó el comportamiento para no
    cambiar lo que el panel muestra por defecto; la etiqueta engañosa queda anotada.
  - GREEN: backend **404/404** (393 + 11 de `MovimientoCajaPaginationTests`), `typecheck` del
    frontend en 0 y 18 archivos de prueba (50 pruebas) en verde. Un fallo previo de
    `useCargarDatosUsuarios.test.tsx` por `waitFor` agotado bajo carga no se reprodujo en solitario.

- **L9** - 2026-12-16, T2.1, tercer corte: `Turnos` y `AuditStock`.
  - `GET api/Turnos` pagina siempre (`page`, `pageSize`) y acepta `pacienteId`, el único filtro que
    el código ya pedía por esa ruta; orden `FechaHora` descendente y después `Id`. `CreatedAtAction`
    de `POST api/Turnos` pasó a apuntar a `GetById`: apuntaba a `GetAll`, que ya no devuelve el
    turno creado ni acepta la ruta con `id`. `GET api/Turnos/rango-fecha` y el resto de las rutas
    del controlador no cambian.
  - `GET api/AuditStock` pagina siempre con orden `Fecha` descendente y después `Id`; no recibe
    filtros porque ninguno existía. Ninguno de los dos listados tiene consumidor activo en la UI
    (`obtenerTurnosPorPacienteId` solo tiene su definición y un import comentado); el único adaptado
    es ese servicio, que pide `pageSize=100` y lee `items`. Si en el futuro un consumidor necesita
    más de una página, tendrá que iterar `page`; pedir una sola página dejaría fuera el resto en
    silencio.
  - Pruebas nuevas: `TurnosAuditPaginationTests.cs` (5: página 2 y total con orden descendente,
    filtro por paciente en el servidor, techo de `pageSize`, página y orden de auditoría, y mapeo de
    campos de auditoría). Las pruebas existentes de `TurnosServicesTests` y
    `AuditStockControllerTest`/`AuditStockServiceTest` se adaptaron de `GetAllAsync` a
    `GetPagedAsync`.
  - GREEN: backend **409/409** (404 + 5 de `TurnosAuditPaginationTests`), `dotnet build -c Release
    -t:Rebuild -warnaserror` en 0, `typecheck` y `lint` del frontend en 0. S1 queda implementado en
    los cuatro listados; T2.1 sigue `en curso` hasta el verificador independiente (la tarea declara
    riesgo ítem 3).

- **L10** - 2026-12-16, T2.1, ronda de corrección tras el verificador independiente (riesgo ítem 3).
  - Veredicto inicial: S1 **no cumple** por dos blockers y desajustes documentales.
  - **Blocker 1 — búsqueda por nombre completo.** La pantalla filtraba sobre `"Nombre Apellido"`
    armado y sobre el DNI; el predicado del servidor comparaba cada columna por separado y además
    incluía el celular (que nunca estuvo en el filtro). Buscar `"Ana Perez"` dejó de encontrar al
    paciente. Se restauró el alcance original: `LIKE` sobre `Nombre + " " + Apellido` y sobre DNI,
    sin celular. Pruebas nuevas en `PacientePaginationTests`: una sobre InMemory y otra sobre
    SQLite para obligar a que el motor relacional traduzca la concatenación (InMemory evalúa en
    memoria y ocultaría una expresión no traducible).
  - **Blocker 2 — panel de Cobro truncado.** `Cobro.tsx` pedía solo la página 1 de cobros (25) y
    no tenía paginador, así que los cobros anteriores desaparecían. Ahora pagina contra el
    servidor con el mismo control que la tabla de Caja, y el filtro/orden los aplica el servidor
    (se quitó el filtro y el orden en el cliente). Los catálogos (medios, sucursales) se cargan en
    un efecto aparte para no repetirlos en cada página.
  - **Advisories corregidos de paso:** `GetEstadisticasAsync` vuelve a unir las claves en blanco
    (`""` y solo espacios) en un único "No especificado", como hacía el cliente; el tipo del query
    de `useCargarDatosCaja` ya no acepta `idCierreCaja` (lo ignoraba en silencio).
  - **Documentos:** `docs/backend.md` sigue diciendo 137 endpoints y 331 pruebas en el resumen;
    `docs/README.md` decía 135 endpoints. Actualizados a 140 endpoints y 411 pruebas.
  - GREEN de la corrección: `dotnet build -c Release -t:Rebuild -warnaserror` en 0, backend
    **411/411** (409 + 2 de búsqueda por nombre completo), `typecheck`/`lint` en 0 y frontend
    18 archivos / 50 pruebas en verde.
  - Recheck del verificador independiente: ambos blockers resueltos (`cumple`) y conteos de
    docs consistentes (140 endpoints, 411 pruebas). **T2.1 cerrado**; sin sweep nuevo.
- **L11** - 2026-12-16, T2.5 (CORS), commit `4d831cc`.
  - Decisión: se conserva CORS con listas explícitas y `AllowCredentials` en lugar de retirar el
    middleware. La UI servida por nginx y el proxy de Vite ya comparten origen, pero Production
    declara orígenes explícitos (incluido `http://localhost:5173`, agregado por el usuario en
    T0.3) y el spec S5 admite esa variante siempre que no haya comodín.
  - RED observado en `CorsTests`: con `AllowedOrigins: ["*"]` en Development, un origen no listado
    recibía `Access-Control-Allow-Origin: *`, el preflight también, el origen listado recibía `*`
    en lugar de su origen y no había `Access-Control-Allow-Credentials`; la configuración de
    Development contenía `*`.
  - GREEN: Development lista solo `http://localhost:5173`; `Program.cs` rechaza `*` al arrancar
    con `InvalidOperationException` y agrega `AllowCredentials` a la política de orígenes
    explícitos. Production no se tocó.
  - Pruebas nuevas: `tests/Integration/CorsTests.cs` (5): origen no listado sin cabeceras CORS en
    GET, origen listado con `Allow-Origin` y `Allow-Credentials`, preflight de origen no listado
    sin cabeceras, y ambos `appsettings` publicados sin `*`.
  - Documentación: `arquitectura.md` (fila CORS), `backend.md` (punto 6 de seguridad, archivos de
    configuración y conteos), `mejoras.md` (M-BE-14), `etapas.md` (M-BE-14 y M-BE-11) y conteos
    en `README.md`.
  - Verificación propia: `dotnet build -c Release -t:Rebuild -warnaserror` en 0; backend
    **416/416** (411 + 5 de `CorsTests`). Sin cambios en frontend.
  - Verificador independiente (riesgo ítem 2): **cumple**, sin blockers. Probó además Production
    (origen listado y no listado) y el preflight con métodos/cabeceras; se plegaron esos casos a
    `CorsTests` (8 casos; backend **419/419**). Aviso pre-existente, fuera de T2.5: el `catch`
    global de `Program.cs` registra el fallo de arranque pero no devuelve código de salida distinto
    de 0. Se actualizaron conteos de pruebas en `clinichm-api/README.md` y `arquitectura.md`.
  - `S5`/`T2.5` cerrados.

- **L12** - 2026-12-16, T2.6 (health y Swagger), commit `528957b`.
  - RED observado en `HealthSwaggerTests`: `GET /api/health/details` respondía `text/plain` con un string JSON escapado en lugar de un objeto JSON, y `/swagger/v1/swagger.json` no declaraba esquema de sesión.
  - GREEN: `HealthCheckController.CheckHealthDetails` devuelve `StatusCode(200|503, response)` con el objeto anónimo (`status`, `checks`, `totalDuration`), sin `JsonSerializer.Serialize`; `GET /api/health` ya devolvía `{ status }`.
  - Swagger: `Program.cs` declara `cookieAuth` (`apiKey` en cookie, nombre `clinichm.dev` en Development y `__Host-clinichm` en Production, reutilizando la variable de la cookie de sesión), requisito de seguridad global y el endpoint `POST /api/auth/login` queda disponible en la misma UI para iniciar sesión y probar endpoints protegidos. `AddSwaggerGen` requiere `Microsoft.OpenApi.Models`.
  - Pruebas nuevas: `tests/Integration/HealthSwaggerTests.cs` (3): liveness como objeto sin `checks`, details como objeto con `checks`, Swagger con esquema/requisito/login y `/swagger/index.html` en 200. Se ajustó la prueba unitaria de `HealthCheckControllerTests` para afirmar que el cuerpo es un objeto y contiene el detalle serializado.
  - Verificación propia: `dotnet build -c Release -t:Rebuild -warnaserror` en 0 (corregido `xUnit2012` en la nueva prueba); backend **422/422**. Sin cambios en frontend.
  - Riesgo: ninguno; no requiere verificador independiente. `S6`/`T2.6` cerrados.
- **L13** - 2026-12-17, T2.7 (configuración estándar), commits `bc83179` y `c77cb46`.
  - RED observado contra la base `b04f0fc` en una copia temporal: `ConfigurationTests` falló en `Development_IncludesUserSecretsInConfigurationChain` (la API no emitía `UserSecretsId` ni incluía el proveedor de secretos) y `HostSetting_OverridesAppsettingsAllowedOrigin` (`Sources.Clear()` descartaba el ajuste del host); `Production_DoesNotLoadUserSecrets` ya pasaba.
  - GREEN: `Program.cs` ya no llama a `Sources.Clear()` ni arma una ruta `conf/` desde `Directory.GetCurrentDirectory()`; usa la cadena estándar de ASP.NET Core (appsettings del content root, UserSecrets en Development, variables de entorno). Como el proyecto desactiva `GenerateAssemblyInfo`, se emite `[assembly: UserSecretsId("clinichm-api-dev")]` en `Program.cs` y se mantiene `<UserSecretsId>` en el csproj para la CLI. `appsettings*.json` se movieron a la raíz de `clinichm-api/`; `conf/` conserva solo `toxinas.json` (se sigue copiando a output y publish para `StockRepository`); `EncrytionSettings.cs` salió a `Utils/EncryptionSettings.cs` (el typo de mensajes queda en M-BE-22). El csproj de tests copia solo `conf/**/*.json` y `CorsTests` lee los `appsettings` del directorio de salida.
  - Pruebas: `ConfigurationTests` (3: proveedor de UserSecrets en Development, ausencia en Production y ajuste del host sobre `AllowedOrigins`) y probes del verificador en `ConfigurationLayoutTests` (3: appsettings en la raíz y no en `conf/`, `conf/` solo con `toxinas.json`, `Program.cs` sin `Sources.Clear()` ni `GetCurrentDirectory()`).
  - Verificación propia: build `-c Release -t:Rebuild -warnaserror` en 0; backend **428/428**; arranque desde dos `cwd` (raíz del repo y carpeta temporal) con MySQL de desarrollo: `/api/health` 200 `{"status":"Healthy"}` y CORS con `Access-Control-Allow-Origin: http://localhost:5173`; `dotnet publish` contiene `appsettings*.json` en la raíz y `conf/toxinas.json`. Frontend sin cambios.
  - Verificador independiente (riesgo ítem 5): S1–S6 `met` (sin cambios), **S7 `met`**, sin blockers; probó además secretos de usuario reales con `APPDATA` aislado y el DLL publicado. Advisories sin ronda de corrección: (A1) ejecutar el DLL publicado desde un `cwd` ajeno pierde `appsettings` por el comportamiento estándar del content root (documentado: `dotnet run --project` desde cualquier carpeta; Docker usa `WORKDIR /app`); (A2) documento ODD desactualizado, corregido en este commit; (A3) referencias históricas a `conf/appsettings*.json` en `mejoras.md`/ADR-001 se dejan como evidencia de la auditoría. Scratch del verificador eliminado.
  - `S7`/`T2.7` cerrados. Siguiente: T2.8 (cliente HTTP tipado).

- **L14** - 2026-12-17, T2.8 (cliente HTTP tipado), commit `414cf65`.
  - RED observado antes de implementar: `apiService` forzaba `Content-Type` en todos los metodos y no existia `request<T>`; los 28 servicios repetian `try/catch + if (!response.ok) throw + response.json()`; `login` devolvia `null`, `fetchCurrentUser` devolvia `null` y `changePassword` devolvia `boolean`, de modo que un 404 no llegaba como `ApiError` con `status`.
  - GREEN: `request<T>(path, options)` en `src/api/apiService.ts` centraliza headers (`Accept` siempre; `Content-Type` solo con body), query string (omite `undefined`/`null`, repite arrays), serializado JSON, parseo `json`/`blob`/`none` (204/205 devuelve `undefined`) y reenvio de `AbortSignal`. `apiService` mantiene `credentials: 'include'`, emite `auth:unauthorized` ante 401 sin notificar, y notifica el motivo del servidor ante 403 sin cerrar la sesion. Los 28 servicios que consumen la API quedaron como declaraciones de endpoints; `DolarHoyService` conserva su `fetch` externo. Contrato de error unificado: `authService` propaga `ApiError`; `AuthProvider` traduce solo el 401 de login a `false` y propaga el resto; `LoginForm` y `PasswordResetForm` capturan el rechazo. `actualizarConResolucion` ya no devuelve `true` y pasa a `Promise<void>` (su unico consumidor ignora el valor).
  - Pruebas: `apiService.test.ts` ampliado (transporte, 401, 403, notificacion, opt-out, `request<T>`, query, 204, blob, none, signal, 404); `services404.test.ts` nuevo con un caso por funcion de servicio (80 casos) que verifica `ApiError` con `status` 404; `authService.test.ts` actualizado al nuevo contrato; `authProvider.test.tsx` con login 401 -> `false` y 429 propagado. Frontend **19 archivos / 146 pruebas** en verde.
  - Verificacion propia: `npm run test` (19/146), `npx tsc -b` sin errores, `npm run lint` sin errores. `npm run build` no se ejecuto en esta tarea; no cambian rutas ni chunks.
  - Documentacion: `docs/frontend.md` (seccion 8 y conteos), `docs/arquitectura.md` (6.4 y testabilidad), `docs/README.md`, `clinichm-ui/README.md`, `docs/mejoras.md` (M-FE-07 `hecho`) y `odd/etapas.md` (M-FE-07 `hecho`).
  - Riesgo: ninguno (item 3 no aplica: los cambios son internos del frontend); sin verificador independiente, solo las comprobaciones propias de la tarea.
  - `S8`/`T2.8` cerrados. Siguiente: T2.9 (deduplicar librerias).

- **L15** - 2026-12-18, T2.9 (deduplicar librerias), commit `b1f8987`.
  - Evidencia inicial: `npm ls` mostraba `apexcharts@4.7.0` junto a `chart.js@4.5.0` y `date-fns@4.1.0` junto a `dayjs@1.11.13`; `react-date-range` arrastraba `date-fns`. Build previo: `vendor-charts` 733,93 kB (209,69 gzip), `vendor-calendar` 301,74 kB (72,81 gzip), `vendor` 174,53 kB (64,88 gzip), `index.css` 80,13 kB (15,11 gzip), entrada ~147 kB gzip.
  - GREEN: se conservan `chart.js` + `react-chartjs-2` (+ `chartjs-plugin-datalabels`) y `dayjs`. `Caja.tsx` migra su serie de movimientos de `react-apexcharts` a `Line`; `AgendaCalendar`, `RecepcionCalendar` y `TurnoCalendar` reemplazan `startOfWeek`/`endOfWeek`/`startOfDay`/`endOfDay`/`startOfMonth`/`endOfMonth` de `date-fns` por `dayjs(...).startOf/endOf(...).toDate()`; `TurnosPorPeriodo.tsx` reemplaza el calendario `react-date-range` por dos `<input type="date">` validados con `dayjs`. Se eliminan `apexcharts`, `react-apexcharts`, `date-fns` y `react-date-range` (12 paquetes), `src/charts/*.d.ts`, `src/declarations/react-date-range.d.ts` y sus ramas en `manualChunks`.
  - Pruebas: sin prueba automatizada nueva; la tarea es deduplicacion de dependencias y migracion mecanica, y el comportamiento se verifico con la suite existente y el build. `npm run test` 19 archivos / 146 pruebas en verde; `npx tsc -b` sin errores; `npm run lint` sin errores; `npm run build` OK.
  - Bundle resultante: `vendor-charts` 733,93 -> 168,43 kB (209,69 -> 57,81 gzip); `vendor-calendar` 301,74 -> 105,76 kB (72,81 -> 32,42 gzip); `vendor` 174,53 -> 109,19 kB (64,88 -> 41,97 gzip); `index.css` 80,13 -> 54,07 kB (15,11 -> 10,45 gzip); entrada ~124 kB gzip; 101 chunks JS. `npm ls` queda solo con `chart.js`/`react-chartjs-2` y `dayjs`.
  - Documentacion: `docs/arquitectura.md` (stack, riesgos, fechas y calidad), `docs/frontend.md` (stack, estructura, reportes, build y verificacion), `docs/README.md`, `clinichm-ui/README.md`, `docs/mejoras.md` (M-FE-10 `hecho`) y `odd/etapas.md` (M-FE-10 `hecho`).
  - Riesgo: ninguno (item 3 no aplica: cambios internos de bundle y UI; `TurnosPorPeriodo` y `Caja` conservan la misma interaccion y datos, aunque el selector de rango pasa de calendario a dos campos de fecha nativos). Sin verificador independiente. `S9`/`T2.9` cerrados. Siguiente: T2.10 (descomponer componentes).

- **L16** - 2026-12-18, T2.10 (descomponer componentes monolíticos), commit `e09dc45`.
  - Alcance: los cinco componentes más grandes quedaron por debajo de 400 líneas, con la lógica en hooks y la presentación en subcomponentes. `ContenedorDatosCaja.tsx` 694 → 191 (`ContenedorDatosCajaTratamientos.tsx` 232, `ContenedorDatosCajaPagos.tsx` 279, `useContenedorDatosCaja.ts` 300); `FormularioNuevoTurno.tsx` 701 → 76 (`FormularioNuevoTurnoCampos.tsx` 355, `useNuevoTurnoFormulario.ts` 399); `TurnosPorEstado.tsx` 567 → 309 (`useTurnosPorEstado.ts` 225); `Caja.tsx` 553 → 351 (`useCajaPanel.ts` 362); `FormularioRecepcion.tsx` 490 → 290 (`useFormularioRecepcionDatos.ts` 250). El commit tocó 24 archivos (+5097/−2069).
  - Pruebas: 64 pruebas nuevas, una suite por hook (14 `useFormularioRecepcionDatos`, 11 `useTurnosPorEstado`, 18 `useCajaPanel`, 10 `useContenedorDatosCaja`, 11 `useNuevoTurnoFormulario`). En `useFormularioRecepcionDatos.test.tsx` el RED observado fue el import sin resolver antes de crear el hook; tras la extracción, todos los hooks y la suite completa quedaron en verde (24 archivos / 210 pruebas).
  - Paridad: la extracción no cambia props, retornos, llamadas a servicios ni UI; los subcomponentes replican el JSX original (tablas, barra de progreso, cotización de dólar, voucher, factura y notas). El efecto de "Sin Cargo" pasó a depender de `totalConDescuento` en lugar de una función recreada por render y solo escribe `pagos` si el monto difiere; el comportamiento observable es equivalente. `useNuevoTurnoFormulario.ts` se condensó de 407 a 399 líneas sin cambio semántico.
  - Verificación final: `npm run test` 24/24 archivos, 210/210 pruebas; `npx tsc -b` exit 0; `npm run lint` exit 0; `npm run build` exit 0 (950 módulos, 101 chunks JS; entrada `index-*.js` 64,53 kB / 19,22 gzip, CSS 54,09 kB / 10,45 gzip, `vendor-charts` 168,43 kB / 57,81 gzip, `vendor-calendar` 105,76 kB / 32,42 gzip). El primer pase completo de tests tuvo un fallo intermitente preexistente en `useCargarDatosUsuarios.test.tsx` bajo carga (timeout; pasó aislado y en el segundo pase completo).
  - Documentación actualizada en el mismo commit: `docs/frontend.md`, `docs/arquitectura.md`, `docs/README.md`, `clinichm-ui/README.md`, `docs/mejoras.md` (M-FE-11 `hecho`), `odd/etapas.md` (M-FE-11 `hecho`, fecha e historial). Se corrigió la ruta de `TurnosPorEstado.tsx` en la superficie de esta tarea.
  - Riesgo: ninguno (ítem 3 no aplica: refactor interno de UI sin comportamiento observable nuevo; se conservan los mismos props, llamadas y salidas). Sin verificador independiente. Native review inoperante en este runtime (`review assess` → `risk: high`, `unassessable`): no se infiere `review_due` ni se emite recibo. `S10`/`T2.10` cerrados; **Etapa 2 cerrada**.
