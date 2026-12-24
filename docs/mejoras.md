# Puntos de mejora — Backend y Frontend

Análisis de mejoras sobre `clinichm-api` (.NET 8) y `clinichm-ui` (React 19).
Cada hallazgo está **verificado en código o reproducido por un comando**, con referencia `archivo:línea`.

> Base analizada: rama `Refactor`, commit `6a8d690` (== `origin/develop`), 2026-12-02.

---

## Resumen ejecutivo

Cinco problemas concentraban el riesgo real del sistema. La Etapa 0 cerró los cuatro críticos y la
rotación de secretos (M-BE-01, M-BE-02, M-BE-03, M-BE-05 y M-SEC-04); la ventana AES de M-BE-03 se
cerró el 2026-12-24 al retirar el cifrado reversible y su migrador:

1. **El API está abierto a cualquiera que tenga la API Key, y esa key viaja dentro del bundle del frontend.** No hay un solo `[Authorize]` y la matriz de roles del backend está vacía. *(M-BE-01 — resuelto en T0.6)*
2. **Existe un endpoint que devuelve la contraseña desencriptada** de cualquier usuario. *(M-BE-02 — resuelto en T0.5)*
3. **Las contraseñas no se hashean**: se cifran con AES y IV fijo, es decir, son recuperables y deterministas. *(M-BE-03 — resuelto en T0.4 y cerrado el 2026-12-24)*
4. **Secretos de producción versionados en el repositorio** (JWT, clave AES, API key, usuarios de MySQL). *(M-SEC-04)*
5. **El JWT se emite pero nunca se exige ni se envía**, por lo que la autenticación del servidor es decorativa. *(M-BE-05 — resuelto en T0.6/T0.7)*

El resto es deuda técnica manejable: 5 tests en rojo con causas claras, un `NullReferenceException`
real, despliegue no reproducible, bundle de 3,16 MB con React duplicado y ausencia total de pruebas
de frontend.

### Fortalezas a preservar

- `dotnet build` limpio: **0 warnings, 0 errores**.
- **320 pruebas** de backend (unitarias + integración) con buena cobertura por servicio y controlador.
- `tsc -b` y `eslint` del frontend pasan sin errores.
- Separación Controller → Service → Repository consistente y DTOs en todas las fronteras.
- Migración inicial, health checks, Serilog, Swagger y Docker ya resueltos.

---

## Cómo leer este documento

| Campo | Significado |
|---|---|
| **Severidad** | Crítico = riesgo de seguridad/datos · Alto = defecto funcional o de entrega · Medio = deuda que ya duele · Bajo = pulido |
| **Esfuerzo** | S ≤ 1 día · M ≤ 1 semana · L > 1 semana |
| **Evidencia** | `archivo:línea` verificada o comando reproducible |

### Índice

| ID | Severidad | Ámbito | Tema |
|---|---|---|---|
| M-BE-01 | Crítico | Ambos | Autorización real inexistente (API Key pública) |
| M-BE-02 | Crítico | Backend | Endpoint que expone contraseñas en claro |
| M-BE-03 | Crítico | Backend | Contraseñas con cifrado reversible |
| M-SEC-04 | Crítico | Ambos | Secretos versionados |
| M-BE-05 | Alto | Ambos | JWT emitido pero no usado |
| M-BE-06 | Alto | Backend | `NullReferenceException` + sync-over-async |
| M-BE-07 | Alto | Backend | Import masivo por reflexión sin controles |
| M-BE-08 | Alto | Backend | Despliegue no reproducible |
| M-BE-09 | Alto | Backend | Proyecto de tests dentro del proyecto API |
| M-FE-01 | Alto | Frontend | Sin pruebas ni CI |
| M-FE-02 | Alto | Frontend | Bundle único de 3,16 MB y React duplicado |
| M-FE-03 | Alto | Frontend | Errores invisibles: 203 `console.*`, sin `ErrorBoundary` |
| M-FE-04 | Alto | Frontend | N+1 en carga de auditorías |
| M-BE-10 | Medio | Backend | Sin paginación en listados |
| M-BE-11 | Medio | Backend | Sin unidad de trabajo |
| M-BE-12 | Medio | Backend | Fuga de detalles internos en errores 500 |
| M-BE-13 | Medio | Backend | Login sin rate limiting |
| M-BE-14 | Medio | Backend | CORS abierto |
| M-BE-15 | Medio | Backend | `new ExcelServices(...)` rompe DI |
| M-BE-16 | Medio | Backend | Comparación de API Key no constante |
| M-BE-17 | Medio | Backend | Health check doblemente serializado |
| M-BE-18 | Medio | Backend | Swagger sin esquema JWT |
| M-BE-19 | Medio | Backend | Configuración frágil (`Sources.Clear` + `conf/`) |
| M-BE-20 | Medio | Backend | Tests no portables (ruta absoluta) |
| M-FE-05 | Medio | Frontend | `logout` puede lanzar `TypeError` al expirar |
| M-FE-06 | Medio | Frontend | `apiBaseUrl` por defecto inválido |
| M-FE-07 | Medio | Frontend | Duplicación del patrón `fetch` |
| M-FE-08 | Medio | Frontend | Política de contraseña inconsistente |
| M-FE-09 | Medio | Frontend | Token en `localStorage` sin refresh |
| M-FE-10 | Medio | Frontend | Librerías duplicadas (gráficos y fechas) |
| M-FE-11 | Medio | Frontend | Componentes de 400–700 líneas |
| M-FE-12 | Medio | Frontend | `@material-tailwind/react` incompatible con React 19 |
| M-BE-21 | Bajo | Backend | READMEs desactualizados |
| M-BE-22 | Bajo | Backend | Mensajes y typos inconsistentes |
| M-BE-23 | Bajo | Backend | Puertos y MySQL expuestos en compose |
| M-BE-24 | Bajo | Backend | `TimeZoneInfo.ClearCachedData()` global |
| M-FE-13 | Bajo | Frontend | Assets sin optimizar |
| M-FE-14 | Bajo | Frontend | Estados de carga/vacío heterogéneos |

---

# Crítico

## M-BE-01 — La autorización real no existe; la API Key es pública

**Estado:** `hecho` (T0.6, 2026-12-07) — `MapControllers().RequireAuthorization()` por defecto, ocho
políticas de capacidad en `AuthPolicies` y `[AllowAnonymous]` solo en login, liveness y webhook. La
API Key y su filtro fueron eliminados.

**Evidencia**
- `grep "[Authorize" Controllers/*.cs` → **0 coincidencias** en los 25 controladores.
- `Utils/ApiKeyFilter.cs:22-31`: exige `X-API-KEY` en todos los endpoints y la compara con `ApiSettings:ApiKey`.
- `conf/AuthRole.json`: solo declara `RolController`, `SucursalesController` y `UsuarioController`, todos con objetos vacíos → `Middleware/AuthenticationMiddleware.cs:33-46` nunca bloquea.
- `clinichm-ui/src/api/config.ts:3`: la API Key tiene **valor literal hardcodeado** como fallback.
- `clinichm-ui/.env.example`: la misma key, versionada.
- El rol se aplica solo en el cliente: `App.tsx:60-68` (`PrivateRoute`).

**Impacto**
Cualquiera que abra el bundle descubre la API Key y puede ejecutar los 135 endpoints:
leer y modificar pacientes, turnos, caja, stock y usuarios. El login y el rol no protegen la API.

**Propuesta**
1. Rotar la API Key y dejar de enviarla al cliente (el backend no la necesita si hay JWT).
2. Exigir JWT por defecto: `builder.Services.AddAuthorization();` + `[Authorize]` global con
   `options.Filters.Add(new AuthorizeFilter())` o `app.MapControllers().RequireAuthorization()`,
   dejando `[AllowAnonymous]` solo en `login`, `health` y `webhook`.
3. Enviar `Authorization: Bearer <token>` desde `apiService`.
4. Reemplazar `AuthRole.json` por políticas por rol (`[Authorize(Roles = "Admin")]`) o por
   policies nombradas; si se conserva el archivo, poblarlo y cubrirlo con tests.
5. Añadir un test de integración que verifique 401 sin token y 403 con rol insuficiente.

**Esfuerzo** M · **Riesgo de no hacerlo** Muy alto

---

## M-BE-02 - `consultarpass` devuelve contraseñas en texto claro

**Estado:** `hecho` (T0.5, 2026-12-06) — el endpoint y su uso en la UI fueron eliminados; el
reemplazo es el flujo autenticado de cambio de contraseña.

**Evidencia**
- `Controllers/UsuarioController.cs:63-80` → `GET api/Usuario/consultarpass?id=|username=`.
- `Services/Implements/UsuarioServices.cs` (`GetByIdOrUsernameAsync`) → `EncryptionHelper.Decrypt(usuario.Password!)`.
- Consumido por `clinichm-ui/src/services/usuariosService.ts` (`ObtenerPasswordUsuario`).

**Impacto**
Con la API Key (M-BE-01) se obtiene la contraseña de cualquier usuario, incluido `Admin`.
Es una exfiltración de credenciales por diseño.

**Propuesta**
Eliminar el endpoint y su uso en el frontend. Si hay un caso de negocio (p. ej. soporte),
sustituirlo por un flujo de *reset* con token de un solo uso, expiración y auditoría.

**Esfuerzo** S · **Riesgo de no hacerlo** Muy alto

---

## M-BE-03 - Contraseñas con cifrado reversible y IV fijo

**Estado:** `hecho` (T0.4, 2026-12-04; cierre 2026-12-24) — las contraseñas se guardan como BCrypt
(`workFactor` 12) y la columna `Password` fue eliminada. La ventana AES quedó cerrada: no existe una
instancia productiva con filas cifradas y se retiraron `EncryptionHelper`, `EncryptionSettings`, el
migrador `--migrate-legacy-passwords` y `Encryption__Key`/`Encryption__IV`; el login solo acepta
hashes BCrypt y una fila con un valor no BCrypt no autentica.

**Evidencia**
- `Utils/EncryptionHelper.cs` cifra/descifra con AES y `IV` tomado de configuración (fijo para todos los registros).
- `Services/Implements/UsuarioServices.cs`: `Encrypt` al crear/actualizar; `Decrypt` para comparar en login.
- `Controllers/UsuarioController.cs:91`: `// || !BCrypt.Net.BCrypt.Verify(...)` → verificación por hash **comentada**.
- `Program.cs:163` inicializa el helper con `conf/appsettings.Development.json` (`Encryption:Key`, `Encryption:IV`).

**Impacto**
- El hash de dos contraseñas iguales es idéntico (IV fijo) → permite comparar usuarios por hash.
- Si se filtra la clave (visible en el repositorio al diagnosticar; ver M-SEC-04, ya resuelto), **todas** las contraseñas se recuperan.
- El modelo de amenaza de un sistema de salud exige hashing unidireccional con sal.

**Propuesta**
1. Migrar a `BCrypt.Net.BCrypt.HashPassword` (ya está la dependencia) con `WorkFactor` ≥ 11.
2. `Verificate` en login; `NeedsRehash` para re-hashear al iniciar sesión.
3. Script de migración único: leer el valor descifrado actual, hashearlo y escribir el nuevo campo.
4. Nunca descifrar en lectura: eliminar `Decrypt` del flujo de autenticación.

**Esfuerzo** M · **Riesgo de no hacerlo** Muy alto

---

## M-SEC-04 - Secretos versionados en el repositorio

**Estado:** `hecho` (T0.1, 2026-12-04) — los secretos salieron de archivos rastreados y se rotaron;
`.env.example` lleva marcadores, `Scripts/check-secrets.ps1` corre en pre-commit (0 hallazgos sobre
el árbol) y la ventana AES de M-BE-03 se cerró el 2026-12-24, retirando sus claves de la
configuración.

**Evidencia (archivos rastreados por Git)**

| Archivo | Secreto |
|---|---|
| `clinichm-api/conf/appsettings.Development.json` | `Jwt:SecretKey`, `Encryption:Key`, `Encryption:IV`, `ApiSettings:ApiKey`, `ConnectionStrings:DefaultConnection` |
| `clinichm-api/docker-compose.yml` | `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD` |
| `.devcontainer/docker-compose.yml` | `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD` |
| `clinichm-ui/.env.example` | `VITE_API_KEY` |
| `clinichm-ui/src/api/config.ts` | API Key literal |

**Impacto**
Los secretos quedan en el historial de Git para siempre; rotarlos no borra el historial.
Se combinan con M-BE-01/M-BE-03 y convierten una filtración del repo en compromiso total.

**Propuesta**
1. Rotar **todos** los valores (JWT, AES, API Key, DB).
2. Mover a variables de entorno / gestor de secretos (`ConnectionStrings__DefaultConnection`,
   `Jwt__SecretKey`, `ApiSettings__ApiKey`). El `Program.cs` ya lee `AddEnvironmentVariables()`.
3. Versionar solo `appsettings.json` sin secretos y un `.env.example` con placeholders.
4. Añadir `gitleaks` o `detect-secrets` como pre-commit/CI.
5. Si el repo es público o compartido, considerar reescritura de historial (decisión del equipo).

**Esfuerzo** S–M · **Riesgo de no hacerlo** Muy alto

---

# Alto

## M-BE-05 — El JWT se emite pero no se exige ni se envía

**Estado:** `hecho` (T0.6/T0.7, 2026-12-07) — el JWT fue reemplazado por una cookie de sesión
`HttpOnly` validada en el servidor; la UI la envía con `credentials: 'include'` y la descubre con
`GET /api/auth/me`.

**Evidencia**
- `Program.cs:69-82` configura `AddJwtBearer`.
- `Services/Implements/AuthServices.cs` emite el token con `expires: DateTime.Now.AddHours(1)`.
- Ningún controlador tiene `[Authorize]` (M-BE-01).
- `clinichm-ui/src/api/apiService.ts` no agrega `Authorization` (solo `X-API-KEY`).

**Impacto**
- La autenticación del servidor no se usa: no hay identidad de usuario en el backend.
- `AuthenticationMiddleware` consulta `context.User` y siempre encontrará un usuario anónimo.
- Uso de `DateTime.Now` en lugar de `DateTime.UtcNow` hace que la vigencia del token dependa de la
  zona horaria del servidor. **Defecto latente**: hoy no se manifiesta porque el token nunca se valida.

**Propuesta**
1. Enviar el token desde el frontend y exigirlo en el backend (con M-BE-01).
2. Cambiar a `DateTime.UtcNow.AddHours(1)`.
3. Añadir refresh token o renovación deslizante; definir `ClockSkew`.
4. Test de integración: token vencido → 401; token válido de rol insuficiente → 403.

**Esfuerzo** M · **Riesgo de no hacerlo** Alto

---

## M-BE-06 - `NullReferenceException` en `GetByIdAsync` de caja + `sync-over-async`

**Estado:** `hecho` (T1.1, 2026-12-12) — las notas se resuelven con una consulta filtrada y
`?.Notas`; no queda `.Result` ni `.Wait()` en rutas de producción.

**Evidencia**
- `Services/Implements/MovimientoCajaService.cs:84-85`:
  ```csharp
  Notas = _repositoryCobroNotas.GetAllAsync().Result
          .FirstOrDefault(n => n.MovId == movimientoCaja.MovRelation)!.Notas
  ```
  El `!` fuerza la desreferencia de `null` cuando el movimiento no tiene nota → excepción.
- La misma consulta en `GetAllAsync` (`:46-47`) sí usa `?.Notas`: inconsistencia.
- **Reproducido**: 3 tests fallan por esta causa.
- Otros `sync-over-async` en producción: `CierreCajaController.cs:75,87`,
  `MovimientoCajaController.cs:64`, `StockController.cs:58`, `AgendaMedicaServices.cs:261`,
  `PagoDeComisionesService.cs:156`, `NotFoundFilter.cs:33`.

**Impacto**
- El detalle de cualquier movimiento de caja sin nota devuelve 500.
- `.Result` sobre una tarea asíncrona en ASP.NET puede provocar *thread pool starvation* y bajo carga, deadlocks.

**Propuesta**
1. Reemplazar por `await` y `?.Notas` (o `?? string.Empty`).
2. Cachear las notas con una sola consulta (`WHERE MovId IN (...)`) en lugar de traer toda la tabla.
3. Prohibir `.Result`/`.Wait()` con una regla de analizador (`CA2007` / `AsyncFixer`) y en revisión.
4. Añadir test de regresión: movimiento sin nota → 200 con `Notas = null`.

**Esfuerzo** S–M · **Riesgo de no hacerlo** Alto

---

## M-BE-07 - Import masivo por reflexión sin controles

**Estado:** `hecho` (T1.2, 2026-12-12) — lista blanca explícita de 13 modelos, límites de tamaño y
filas, validación de extensión y MIME, y registro con `ILogger`.

**Evidencia**
- `Controllers/ImportDataController.cs:38-43`: `POST api/ImportData/import/{modelo}` recibe `IFormFile`.
- `Services/Implements/ExcelServices.cs:74-160`: `ObtenerModelo(modelo)`, `Activator.CreateInstance`,
  `prop.SetValue`, y `typeof(AppDbContext).GetMethod("Set").MakeGenericMethod(tipoModelo)`.
- No hay validación de tamaño de archivo (`file.Length` solo se compara con 0, `:71`).
- `ImportDataController.cs:19`: `_excelService = new ExcelServices(_context)` — instanciación directa.

**Impacto**
- El nombre del modelo es una entrada libre que se resuelve por reflexión: permite escribir en
  **cualquier** `DbSet`, incluido `Usuario` (con el hash de contraseña que elija el atacante).
- Sin límite de tamaño ni de filas: un Excel grande agota memoria/CPU.
- Rompe DI y el ciclo de vida del servicio.

**Propuesta**
1. Lista blanca explícita de modelos importables (`switch` o diccionario) — nunca `Type.GetType` libre.
2. Límite de `RequestSizeLimit` y de filas; validación de extensión y MIME.
3. Inyectar `IExcelService` por constructor y registrarlo en DI.
4. Ejecutar la importación en lote con transacción y reporte de errores por fila.
5. Eliminar `Console.WriteLine` (`ExcelServices.cs:78`) a favor de `ILogger`.

**Esfuerzo** M · **Riesgo de no hacerlo** Alto

---

## M-BE-08 - El despliegue no es reproducible desde el repositorio

**Estado:** `hecho` (T0.2/T0.3, 2026-12-04) — `Migrations/` está versionado, `Database:*` se resuelve
por entorno y el arranque aplica migraciones pendientes; compose levanta API + MySQL desde un clon
limpio y `GET /api/health` responde a través de nginx.

**Evidencia**
- `Migrations/` está en `.gitignore` **y** en `.dockerignore`: `git ls-files clinichm-api/Migrations` → vacío.
- `conf/appsettings.Production.json` está en `.gitignore` y no está versionado.
- `clinichm-api/docker-compose.yml` solo define `ASPNETCORE_ENVIRONMENT=Production` y `TZ`; no inyecta connection string.
- `Program.cs:59` y `:119` usan `GetConnectionString("DefaultConnection")!`: sin ese valor la app falla al arrancar.
- `conf/appsettings.json` (versionado) solo contiene `Logging`.

**Impacto**
- Un clon limpio no puede crear la base (`dotnet ef database update` imposible sin migraciones).
- El contenedor de producción no arranca sin un archivo colocado manualmente fuera de Git.
- El esquema real solo existe en `Scripts/datamodelDB.sql`, sin proceso documentado de aplicación.

**Propuesta**
1. Versionar `Migrations/` (quitar de ambos `.gitignore`/`.dockerignore`) o mover el esquema a un
   proyecto de migraciones dedicado.
2. Versionar `appsettings.Production.json` **sin secretos** y resolver credenciales por variables
   de entorno en compose (referencia a M-SEC-04).
3. Añadir un paso de migración al arranque o al `entrypoint` del contenedor.
4. Documentar el bootstrap de BD en `README.md`.

**Esfuerzo** S–M · **Riesgo de no hacerlo** Alto

---

## M-BE-09 - El proyecto de tests vive dentro del proyecto API

**Estado:** `hecho` (T1.3, 2026-12-12) — el proyecto de pruebas es `clinichm-api.Tests/`, hermano
del proyecto API; `clinichm-api.csproj` ya no referencia paquetes de test y el `Dockerfile` no
necesita `rm -rf Tests`.

**Evidencia**
- `clinichm-api/Tests/Tests.csproj` está anidado bajo el directorio del proyecto API.
- `clinichm-api.csproj:27-29,40` referencia `xunit`, `Microsoft.NET.Test.Sdk`, `EF InMemory` y `Moq`
  (dependencias de test en el proyecto de producción).
- Verificado: `bin/Debug/net8.0/clinichm-api.deps.json` publica `xunit 2.5.3` y el runtime lleva
  `xunit.*.dll`.
- `Dockerfile:11`: `RUN rm -rf Tests` como parche para que `dotnet publish` no incluya las pruebas.

**Impacto**
- El artefacto de producción incluye framework de test y dobles de prueba (superficie y peso extra).
- `dotnet publish` depende de un `rm -rf` frágil; el `deps.json` sigue arrastrando xunit.
- Los archivos de test se compilan dos veces (en API y en Tests).

**Propuesta**
1. Mover `Tests/` a `clinichm-api.Tests/` como hermano del proyecto API.
2. Quitar de `clinichm-api.csproj` los paquetes `xunit`, `Moq`, `Test.Sdk`, `EF InMemory`.
3. Eliminar `RUN rm -rf Tests` del Dockerfile.
4. Actualizar la `.sln` y el pipeline.

**Esfuerzo** S · **Riesgo de no hacerlo** Alto

---

## M-FE-01 - Sin pruebas automatizadas ni CI

**Estado:** `hecho` (T1.4, 2026-12-12; cierre 2026-12-24) — Vitest + Testing Library cubren
autenticación, guardas, cliente HTTP, mappers, hooks de carga y estados de UI (`npm run test`: 27
archivos / 220 pruebas), existen `npm run typecheck` y `npm run lint`, y `.github/workflows/ci.yml`
ejecuta backend y frontend (con verificación de inventario de README) en cada PR y push a
`main`/`improve/**`. La protección de rama en GitHub no aplica: la cuenta está en el plan Free, que
no ofrece la función (decisión registrada el 2026-12-24).

**Evidencia**
- `package.json`: scripts `dev`, `build`, `lint`, `preview` — **no existe `test`**.
- No hay `vitest`, `jest`, `@testing-library/*` en dependencias.
- No existe `.github/workflows/` ni configuración de CI en el repositorio.
- 57 páginas, 18 hooks y 28 servicios sin cobertura.

**Impacto**
Cualquier refactor del frontend (que es donde está el 60 % del código) es una apuesta.
El backend tiene 295 pruebas; el frontend, cero: asimetría que desincentiva tocar la UI.

**Propuesta**
1. Añadir Vitest + React Testing Library + `jsdom`.
2. Empezar por lo de mayor valor: `AuthProvider`, `PrivateRoute`, `apiService`, mappers y
   los hooks de carga (con `fetch` mockeado).
3. Añadir `npm run test` y `npm run typecheck` al pipeline.
4. Crear CI (GitHub Actions) que ejecute en cada PR: `dotnet build` + `dotnet test`,
   `npm ci` + `lint` + `typecheck` + `test` + `build`.

**Esfuerzo** M · **Riesgo de no hacerlo** Alto

---

## M-FE-02 - Bundle único de 3,16 MB y React duplicado

**Estado:** `hecho` (T1.6, 2026-12-12) — 47 chunks; la entrada carga 147 kB gzip (React, router y
resto de vendor) y cada pantalla es su propio chunk; gráficos (210 kB gzip) y calendario (73 kB gzip)
se descargan solo al entrar a caja/reportes o turnos/agenda. `npm ls react` con una sola copia
(19.1.0). Se retiró `@material-tailwind/react` y `recharts` (sin uso).

**Evidencia**
- Build: `dist/assets/index-*.js` = **3.159,49 kB** (786,13 kB gzip); Vite advierte sobre chunks > 500 kB.
- No hay `React.lazy`, `Suspense` ni `manualChunks` en `vite.config.ts`.
- `npm ls react` → `react@19.1.0` (app) y **`react@18.3.1` anidado** en `@material-tailwind/react@2.0.5`
  (`peerDependencies: "react": "^16 || ^17 || ^18"`).
- `@heroicons/react` también duplicado: 1.0.6 directo + 2.2.0 transitivo.

**Impacto**
- Primera carga muy lenta en redes móviles o clínicas con mala conectividad.
- Dos copias de React pueden romper hooks/contexto dentro de componentes Material.
- Un `preview`/`build` lento desincentiva el despliegue continuo.

**Propuesta**
1. Rutas con `React.lazy` + `Suspense` por módulo (`Caja`, `Stock`, `Reportes`, `Turnos`).
2. `build.rollupOptions.output.manualChunks` para `react`, `charts`, `calendar`.
3. Resolver M-FE-12 (React 19 vs Material Tailwind) — actualizar la librería o migrar a otra
   alternativa, y deduplicar React.
4. Cargar gráficos solo en las páginas de reportes (import dinámico).
5. Objetivo medible: chunk inicial < 500 kB gzip.

**Esfuerzo** M · **Riesgo de no hacerlo** Alto

---

## M-FE-03 - Errores invisibles para el usuario

**Estado:** `hecho` (T1.5, 2026-12-12) — `apiService` rechaza con `ApiError` (`status`, `code`,
`message`, `details`) y publica una notificación salvo en el 401; `NotificationProvider` muestra los
avisos y `ErrorBoundary` cubre el render en `main.tsx`; `console.*` quedó reducido a `utils/logger.ts`
(rama `import.meta.env.DEV`, eliminada al compilar), con regla ESLint `no-console` y
`esbuild.drop: ['console']`. El bundle de producción tiene 0 llamadas a `console`.

**Evidencia**
- **203** ocurrencias de `console.log/error/warn` en `src/`.
- **0** `ErrorBoundary` / `componentDidCatch` en todo `src/`.
- Patrón repetido en los 28 servicios: `catch (e) { console.error(...); throw e; }`, y el componente
  que llama muchas veces no captura (p. ej. `useCargarDatosUsuarios.ts:26-28` solo registra).
- Solo **2** usos de `alert()`.

**Impacto**
Un fallo de red, un 500 o un 403 se traducen en una pantalla vacía o congelada sin explicación.
El equipo se entera solo por la consola del navegador del usuario.

**Propuesta**
1. `ErrorBoundary` raíz y por módulo, con pantalla de recuperación.
2. Capa de notificación central (toast) conectada a los errores de `apiService`.
3. Normalizar `apiService` para lanzar un `ApiError` tipado (`status`, `code`, `message`) y dejar
   que un hook/contexto decida cómo mostrarlo.
4. Retirar `console.*` del bundle de producción (regla ESLint `no-console` con `allow` en dev).

**Residual (no bloquea el cierre):** varios servicios conservan guardas `if (!response.ok)` que ya
nunca se ejecutan, porque `apiService` rechaza antes. Quedan como limpieza mecánica para una pasada
posterior; no cambian el comportamiento.

**Esfuerzo** M · **Riesgo de no hacerlo** Alto

---

## M-FE-04 — N+1 en la carga de auditorías de usuarios

**Estado:** `hecho` (T1.7, 2026-12-14) — `GET /api/UsuarioAudit/sessions?userIds=...` devuelve la
última sesión de cada usuario en una sola petición (`GROUP BY UsuarioId` + `MAX(Id)` en la base) y
`useCargarDatosUsuarios` la consume una vez, con cualquier cantidad de usuarios. El perfil conserva
su historial de cinco sesiones vía `GET /api/UsuarioAudit/{id}`.

**Evidencia** (antes)
- `src/hooks/useCargarDatosUsuarios.ts:39-40`:
  ```ts
  for (const usuario of usuarios) {
    const auditorias = await ObtenerUsuarioAudit(usuario.id);
  ```
  Serie de peticiones HTTP, una por usuario, sin paralelismo ni caché.

**Evidencia** (después)
- Una sola llamada a `ObtenerSesionesPorLote(usuarios.map(u => u.id))`; la prueba con 50 usuarios
  cuenta **una** petición.
- `services/usuarioAuditService.test.ts` y `hooks/useCargarDatosUsuarios.test.tsx` cubren el lote y
  el camino de error; `UsuarioAuditBatchEndpointTests` cubre ruta, binding, `401` y `400`.
- Límite de 200 ids por petición; backend 365/365 pruebas.

**Impacto**
Con 50 usuarios son 50 round-trips secuenciales al abrir la pantalla de Usuarios; el tiempo crece
linealmente con la plantilla.

**Propuesta**
1. Endpoint backend que devuelva auditorías de todos los usuarios en una llamada
   (`GET api/UsuarioAudit?desde=&hasta=`).
2. Mientras tanto, `Promise.all` en lugar de `for await`.
3. Cachear el resultado mientras la vista está montada.

**Esfuerzo** S–M · **Riesgo de no hacerlo** Alto

---

# Medio

## M-BE-10 - Listados sin paginación ni filtros

**Estado:** `hecho` (T2.1, 2026-12-16) - `GET api/Pacientes`, `GET api/Turnos`,
`GET api/MovimientoCaja` y `GET api/AuditStock` pagan siempre y ordenan de forma determinista en el
servidor (`Repository<T>.GetPagedAsync`, `PagedResult<T>`, `Pagination.Normalize` con techo 100);
no existe la variante que devuelva la tabla completa. Los filtros de la pantalla se movieron al
servidor y los consumidores del universo completo usan `GET api/Pacientes/estadisticas`,
`GET api/MovimientoCaja/resumen` y `GET api/MovimientoCaja/cierre/{idCierreCaja}`. Cobertura:
`PacientePaginationTests.cs`, `MovimientoCajaPaginationTests.cs` y `TurnosAuditPaginationTests.cs`.

**Evidencia** `Repositories/Repository.cs:14`: `GetAllAsync()` devuelve `_dbSet.ToListAsync()` completo.
En todo el backend solo hay **2** usos de `Skip`/`Take`.

**Impacto** `Pacientes`, `Turnos`, `MovimientosCaja` y `AuditStock` crecen sin techo; cada listado
materializa la tabla entera y la serializa.

**Propuesta** Paginación por `page`/`pageSize` con envelope (`items`, `total`), filtros del lado del
servidor y proyección a DTO en la consulta (`Select`) para no traer columnas innecesarias.

**Esfuerzo** M

---

## M-BE-11 - Sin unidad de trabajo

**Estado:** `hecho` (T2.2, 2026-12-15) - `Repository<T>` ya no confirma por operación: `AddAsync`,
`UpdateAsync` y `DeleteAsync` solo marcan la entidad y el servicio confirma con `SaveAsync`. Los dos
flujos que escriben en varias tablas -cobro y cierre de caja- abren una transacción
(`BeginTransactionAsync`) y confirman al final; si algo falla, el motor deshace todo. El cierre de
caja dejó además de usar una lista estática compartida entre requests. Cobertura:
`clinichm-api.Tests/Repositories/RepositorySaveTests.cs`, `CierreCajaAtomicityTests.cs` y
`CobrosAtomicityTests.cs`, estos dos últimos sobre SQLite en memoria porque el proveedor InMemory no
soporta transacciones.

**Evidencia** `Repository<T>` ejecutaba `SaveChangesAsync` en `AddAsync`, `UpdateAsync` y `DeleteAsync`.
Un servicio que toca dos repositorios no podía confirmar o revertir el conjunto.

**Impacto** Escrituras parciales ante error a mitad de un flujo (cobro + movimiento + auditoría).

**Propuesta** Mover `SaveChanges` a la capa de servicio/proyecto (patrón Unit of Work) y envolver
los flujos compuestos en `IDbContextTransaction`.

**Esfuerzo** M

---

## M-BE-12 — Fuga de detalles internos en respuestas 500

**Estado:** `hecho` (T2.3, 2026-12-14) — `ExceptionMiddleware` responde
`{ code, message, traceId }` con un mensaje genérico; el mensaje de la excepción queda solo en
Serilog, correlacionado por el `TraceIdentifier` que devuelve el cuerpo. El `401` dejó de devolver
`unauthorizedEx.Message`. La importación masiva también dejó de devolver el mensaje del proveedor
(`ExcelServices.cs:151`). Cobertura: `clinichm-api.Tests/Middleware/ExceptionMiddlewareTests.cs` y
`ExcelServicesTest.CargarMasivoExcel_ErrorDeGuardado_NoDevuelveElMensajeDelMotor`.

**Evidencia** `Middleware/ExceptionMiddleware.cs`: la respuesta incluye `ex.Message` y
`InnerException?.InnerException?.Message`. Además duplica la normalización que ya hacen
`NotFoundFilter` y `BadRequestFilter` (registrados en `Program.cs:106-107`).

**Impacto** Expone nombres de tablas, columnas y mensajes de MySQL al cliente; facilita
reconocimiento en un ataque.

**Propuesta** Responder `{ code, message }` genérico con un `traceId` correlacionado en Serilog;
mantener el detalle solo en el log.

**Esfuerzo** S

---

## M-BE-13 — Login sin rate limiting ni bloqueo

**Estado:** `hecho` (T0.8, 2026-12-10) - `LoginAttemptLimiter` sobre `IMemoryCache` cuenta cinco fallos por minuto por usuario y por IP y responde `429` antes de validar credenciales; no incluye bloqueo persistente (`423`) ni backoff progresivo.

**Evidencia** `UsuarioController.cs:82-135` no tiene throttling; no hay `AddRateLimiter` en `Program.cs`.

**Impacto** Fuerza bruta ilimitada sobre `api/Usuario/login` (y la política de contraseñas permite
6–12 caracteres alfanuméricos).

**Propuesta** `AddRateLimiter` por IP + usuario, backoff progresivo, bloqueo temporal tras N fallos
y auditoría de intentos fallidos.

**Esfuerzo** S

---

## M-BE-14 - CORS abierto

**Estado:** `hecho` (T2.5, 2026-12-16) - `appsettings.Development.json` lista `http://localhost:5173`
en lugar de `*`; `Program.cs` rechaza el comodín al arrancar y la política usa orígenes explícitos
con `AllowCredentials`. Production ya listaba orígenes explícitos.

**Evidencia** `conf/appsettings.Development.json` → `"AllowedOrigins": ["*"]`; `Program.cs:87-99`
aplica `WithOrigins(allowedOrigins)`.

**Impacto** Cualquier origen puede llamar al API desde un navegador (combinado con M-BE-01,
facilita ataques desde páginas de terceros).

**Propuesta** Listar explícitamente los orígenes por entorno; nunca `*` en producción.

**Esfuerzo** S

---

## M-BE-15 - Instanciación directa de servicios

**Estado:** `hecho` (T1.2, 2026-12-12) — los tres controladores reciben `IExcelService` por
constructor y `ExcelServices` registra con `ILogger`.

**Evidencia** `ImportDataController.cs:19`: `_excelService = new ExcelServices(_context);`
También `ExcelServices.cs:78` usa `Console.WriteLine` en lugar de `ILogger`.

**Impacto** Rompe DI, impide mockear en tests y duplica la configuración de logging.

**Propuesta** Registrar `IExcelService` en `ServiceCollectionExtensions` e inyectarlo.

**Esfuerzo** S

---

## M-BE-16 — Comparación de API Key no constante en tiempo

**Estado:** `hecho` (T0.6, 2026-12-07) — `ApiKeyFilter` fue eliminado junto con la API Key; la
superficie ya no existe.

**Evidencia** `ApiKeyFilter.cs:28`: `key != _apiKey` compara strings con salida temprana.

**Impacto** Aunque el riesgo práctico es bajo por latencia de red, es una mala práctica en
comparaciones de secretos.

**Propuesta** `CryptographicOperations.FixedTimeEquals` sobre bytes UTF-8.

**Esfuerzo** S

---

## M-BE-17 — Health check doblemente serializado

**Estado:** `hecho` (T2.6, 2026-12-16) — `CheckHealthDetails` devuelve `StatusCode(código, response)` con el objeto anónimo; el cliente recibe `{ status, checks, totalDuration }` sin doble serialización.

**Evidencia** `Controllers/HealthCheckController.cs`: serializa a `jsonResponse` y luego
`return Ok(jsonResponse)` → el cliente recibe un **string** JSON escapado, no un objeto.

**Impacto** Los consumidores (monitoreo, `serviceHealthCheck.sh`) deben parsear dos veces; el
contrato no es el esperado.

**Propuesta** `return StatusCode(code, response)` con el objeto anónimo.

**Esfuerzo** S

---

## M-BE-18 — Swagger incompleto

**Estado:** `hecho` (T2.6, 2026-12-16) — Swagger declara el esquema `cookieAuth` (`apiKey` en cookie, nombre vigente `clinichm.dev`/`__Host-clinichm`), el requisito global y el endpoint `POST /api/auth/login` para iniciar sesión y probar endpoints protegidos.

**Evidencia** `Program.cs:132-161` declara solo el esquema `ApiKey`; no hay `Bearer`.

**Impacto** No se puede probar un endpoint protegido con JWT desde Swagger UI, lo que empuja a
probar contra producción.

**Propuesta** Añadir `OpenApiSecurityScheme` tipo `Http`/`bearer`, junto con el de API Key mientras
convivan.

**Esfuerzo** S

---

## M-BE-19 - Configuración frágil

**Estado:** `hecho` (T2.7, 2026-12-17) - se eliminaron `Sources.Clear()` y la búsqueda de `conf/` relativa al directorio de trabajo; `appsettings*.json` viven en la raíz del proyecto y se cargan por la cadena estándar de ASP.NET Core (content root, secretos de usuario en Development vía `UserSecretsId` `clinichm-api-dev` y variables de entorno). `conf/` queda solo con `conf/toxinas.json` (configuración de dominio) y `EncryptionSettings` se movió a `Utils/` (retirada luego al cerrar M-BE-03 el 2026-12-24).

**Evidencia** `Program.cs:46-53`: `builder.Configuration.Sources.Clear()` y
`SetBasePath(Directory.GetCurrentDirectory() + "/conf")`.

**Impacto** La app solo arranca si el proceso se lanza desde un directorio que contenga `conf/`;
`dotnet run` desde otro cwd o un test de integración falla. Se pierden `appsettings` por defecto y
`UserSecrets`.

**Propuesta** Usar la configuración estándar (base path = content root) y mover `conf/` a
`appsettings.{Environment}.json` en la raíz del proyecto; conservar solo `AuthRole.json` como
configuración de dominio.

**Esfuerzo** S–M

---

## M-BE-20 — Tests no portables

**Evidencia** `Tests/ImportDataControllerTest.cs:38` y `Tests/ExcelServicesTest.cs:62` usan la ruta
absoluta `C:\Clinichm-api\Mocks\Medicos_TestPlantilla.xlsx`.

**Impacto** 2 tests fallan en cualquier máquina que no sea la original (verificado aquí).

**Propuesta** Resolver con `Path.Combine(AppContext.BaseDirectory, "Mocks", ...)` y copiar el mock
al output (`<None CopyToOutputDirectory="PreserveNewest" />`). Eliminar el path absoluto.

**Esfuerzo** S

---

## M-FE-05 — `logout` puede lanzar `TypeError` al expirar el token

**Estado:** `hecho` (T0.7, 2026-12-07) — `logout` ya no accede a `user!.usuarioId`: llama a
`POST /api/auth/logout`, limpia el estado y navega aunque la sesión haya expirado.

**Evidencia** `src/utils/authProvider.tsx:149-150`:
```ts
localStorage.removeItem("token");
logoutUsuario(user!.usuarioId);
```
`logout` se invoca desde los `setTimeout` de las líneas 66 y 142, creados en un render donde
`user` todavía es `null`. Al cumplirse el temporizador, `user!` es `null` → `Cannot read properties of null`.

**Impacto** Al vencer la sesión, la app lanza una excepción en el callback y no completa la limpieza
ni la navegación. Los timers tampoco se cancelan al desmontar.

**Propuesta** Guardar `usuarioId` en una ref antes de programar el timeout; `logout` debe aceptar el id
como parámetro, limpiar el timer con `clearTimeout` en cleanup y navegar a `/login`.

**Esfuerzo** S

---

## M-FE-06 — `apiBaseUrl` por defecto inválido

**Estado:** `parcial` (T0.7, 2026-12-07) - `config.ts` usa `/` como base por defecto y el bundle ya no
rompe al importarse sin `VITE_API_BASE_URL`. Falta la validación explícita al cargar.

**Evidencia** `src/api/config.ts:2`: `apiBaseUrl: import.meta.env.VITE_API_BASE_URL || '/'`.
`config.endpoints.ts` hace `new URL('api/Medicos', config.apiBaseUrl)`. **Verificado en Node**:
`new URL('api/Medicos','/')` → `TypeError: Invalid URL`.

**Impacto** Cualquier build sin `VITE_API_BASE_URL` (o un `.env` mal copiado) rompe en el import
del módulo, con un error opaco en el arranque.

**Propuesta** Validar la variable al cargar (fallar rápido con mensaje claro) y construir URLs con
`new URL(path, new URL(base, window.location.origin))` o concatenación normalizada.

**Esfuerzo** S

---

## M-FE-07 - Duplicación del patrón de acceso a datos

**Estado:** `hecho` (T2.8, 2026-12-17) - `request<T>(path, options)` en `src/api/apiService.ts`
centraliza headers, query string, parseo (`json`/`blob`/`none`), `ApiError`, `AbortSignal` y el
manejo de 401/403; los 28 servicios que consumen la API quedan como declaraciones de endpoints.
El contrato de error es único: `login`, `fetchCurrentUser` y `changePassword` propagan `ApiError`
(`AuthProvider` traduce solo el 401 de login a "credenciales inválidas"; `LoginForm` y
`PasswordResetForm` capturan el rechazo). `DolarHoyService` sigue con `fetch` propio porque es una
API externa.

**Evidencia** 82 llamadas a `apiService` repartidas en 28 servicios; el bloque
`try/catch + if (!res.ok) throw` se repite casi idéntico. `loginUsuario` devuelve `''`,
`cambiarPassUsuario` devuelve `boolean` y el resto lanza excepción.

**Impacto** Cambiar el manejo de errores o añadir `Authorization` obliga a tocar 28 archivos;
el contrato de error es distinto según el servicio.

**Propuesta** Un cliente tipado (`request<T>(path, options)`) que centralice headers, parseo,
`ApiError` y `AbortSignal`; los servicios quedan como declaraciones de endpoints.

**Esfuerzo** M

---

## M-FE-08 — Política de contraseña inconsistente entre capas

**Estado:** `hecho` (T0.4/T0.7, 2026-12-07) — la regla vive en `Utils/PasswordPolicy.cs` (12-128,
sin restricción de caracteres); `LoginForm` no filtra ni trunca y `PasswordResetForm` valida el
mismo mínimo antes de enviar.

**Evidencia**
- `src/components/Login/LoginForm.tsx:97-101`: filtra a `[a-zA-Z0-9!@#$%]` en `onInput`, mutando
  silenciosamente lo que el usuario escribe.
- `:96`: `maxLength={12}`; `:141`: mensaje "Debe tener entre 6 y 12 caracteres".
- Backend: no valida longitud ni complejidad; `EncryptionHelper` no impone nada.

**Impacto** Contraseñas débiles, y usuarios cuya contraseña contiene otro carácter no pueden
iniciar sesión sin explicación. La regla vive solo en el cliente.

**Propuesta** Definir la política en el backend (DataAnnotations/validator) y reflejarla en Zod;
permitir cualquier carácter imprimible, longitud mínima 12, y no truncar entrada del usuario.

**Esfuerzo** S

---

## M-FE-09 — Token en `localStorage` sin renovación

**Estado:** `hecho` (T0.7, 2026-12-07) — la UI ya no guarda ningún token: la sesión es una cookie
`HttpOnly` con expiración deslizante de 8 h y tope de 12 h. `jwt-decode` fue eliminado.

**Evidencia** `authProvider.tsx:90` (`localStorage.setItem`), `:34` (lectura), sin refresh token.

**Impacto** Expuesto a XSS (el token se puede leer desde cualquier script inyectado); sesión
cortada cada 60 minutos sin aviso.

**Propuesta** Evaluar cookie `HttpOnly; Secure; SameSite=Strict` con el backend emitiendo cookie,
o mantener memoria + refresh token. En cualquier caso, añadir aviso de expiración próxima.

**Esfuerzo** M

---

## M-FE-10 — Librerías redundantes

**Estado:** `hecho` (T2.9, 2026-12-18) - quedó `chart.js` (+ `react-chartjs-2`) como única librería
de gráficos y `dayjs` como única de fechas; se retiraron `apexcharts`, `react-apexcharts`,
`date-fns` y `react-date-range` junto con sus declaraciones locales. Build: `vendor-charts`
209,69 → 57,81 kB gzip, `vendor-calendar` 72,81 → 32,42 kB gzip, entrada 147 → 124 kB gzip.

**Evidencia** `package.json`: `apexcharts` + `chart.js` + `recharts` (gráficos) y `date-fns` + `dayjs` (fechas).

**Impacto** Peso y APIs distintas para el mismo problema; más superficie de actualización.

**Propuesta** Elegir una de cada (Recharts o Chart.js; `date-fns` o `dayjs`) y migrar de forma
incremental; medir el impacto en el bundle.

**Esfuerzo** M

---

## M-FE-11 — Componentes monolíticos

**Estado:** `hecho` (T2.10, 2026-12-18) - los cinco componentes quedaron por debajo de 400 líneas:
`ContenedorDatosCaja.tsx` 191 (+ `ContenedorDatosCajaTratamientos.tsx` 232 y
`ContenedorDatosCajaPagos.tsx` 279), `FormularioNuevoTurno.tsx` 76
(+ `FormularioNuevoTurnoCampos.tsx` 355), `TurnosPorEstado.tsx` 309, `Caja.tsx` 351 y
`FormularioRecepcion.tsx` 290. La lógica pasó a cinco hooks con pruebas
(`useContenedorDatosCaja`, `useNuevoTurnoFormulario`, `useTurnosPorEstado`, `useCajaPanel`,
`useFormularioRecepcionDatos`).

**Evidencia** Archivos más grandes: `ContenedorDatosCaja.tsx` 694 líneas,
`FormularioNuevoTurno.tsx` 700, `TurnosPorEstado.tsx` 566, `Caja.tsx` 543,
`FormularioRecepcion.tsx` 489. **87** `useEffect` en `src/`.

**Impacto** Difícil de testear y de revisar; los `useEffect` encadenados generan renders y
peticiones innecesarias.

**Propuesta** Extraer lógica a hooks (`useCaja`, `useFormularioTurno`), dividir en
contenedor/presentacional y aplicar el patrón ya usado en `hooks/`.

**Esfuerzo** L

---

## M-FE-12 - `@material-tailwind/react` incompatible con React 19

**Estado:** `hecho` (T1.6, 2026-12-12) — se retiró la dependencia en lugar de forzar un override:
los cuatro componentes usados (`Card`, `Typography`, `Tooltip`, `Checkbox`) se reimplementaron en
`components/common/ui` con Tailwind, y `ThemeProvider` desapareció de `main.tsx`. React queda en una
sola copia (19.1.0) y `@heroicons/react` en 1.0.6.

**Evidencia** `@material-tailwind/react@2.0.5` declara `peerDependencies: react ^16 || ^17 || ^18`.
`npm ls react` muestra `react@18.3.1` anidado bajo la librería y `react@19.1.0` en la app.

**Impacto** Dos runtimes de React en el bundle; riesgo de contexto/hooks rotos en componentes
Material; actualizaciones bloqueadas.

**Propuesta** Evaluar `@material-tailwind/react` v3 (si soporta React 19) o reemplazar los
componentes usados (`Card`, `Typography`, `Tooltip`, `Dialog`) por alternativas compatibles.
Mientras tanto, `overrides` en `package.json` para forzar una sola copia de React.

**Esfuerzo** M

---

# Bajo

## M-BE-21 - READMEs desactualizados

**Estado:** `hecho` (T3.1, 2026-12-23) — ambos README se actualizaron para la sesión por cookie,
las políticas, el conteo de pruebas y las variables de entorno, y CI verifica el inventario con
`Scripts/verify-readme-inventory.ps1` en cada proyecto (controladores y endpoints, servicios,
repositorios, modelos, DTOs y pruebas).

`clinichm-api/README.md` describe `Services/Implements/` como si estuviera vacío, lista 62 tests
(hay 320) y menciona 28 DbSets con nombres que no coinciden uno a uno. `clinichm-ui/README.md`
omite módulos existentes (`Reportes/Paciente`, `stock/NuevoIngreso`).

**Propuesta** Regenerar los README a partir de esta documentación y añadir una verificación en CI
que falle si cambia el inventario de controladores sin actualizar la tabla.

---

## M-BE-22 — Mensajes y typos inconsistentes

**Estado:** `hecho` (T3.2, 2026-12-23) — corregidos seis mensajes con typos o concordancia errónea
(`usario`, `usurio`, `delk`, `esoecialidad`, `obligatorias.`, `cotizacion dolar`); prueba de
regresión para el mensaje visible de `GetReporteCierreCentral`.

`"Error al agregar un usario"` (`UsuarioServices.cs`), mezcla de español e inglés en identificadores y
mensajes (`GetAll`, `AddAsync` + "Error al..."). El typo `EncrytionSettings` ya se corrigió al mover la
clase a `Utils/EncryptionSettings.cs` en T2.7; quedan los mensajes para T3.2.

**Propuesta** Unificar mensajes de error en español neutro y corregir nombres de archivo/clase.

---

## M-BE-23 - Puertos y base de datos expuestos

**Estado:** `hecho` (T3.3, 2026-12-23) — ambos compose dejan de publicar MySQL en el host
(`database:3306` / `mysql:3306` solo en la red de compose) y el `command` queda en
`--lower_case_table_names=1`, conservando `sql_mode` y `caching_sha2_password` por defecto;
prueba de regresión en `ComposeInfrastructureTests`. El acceso desde el host usa
`docker compose exec` o un override local no versionado.

`clinichm-api/docker-compose.yml` publica MySQL en `3306:3306` con contraseña en claro y la API en
`8080:80` sin TLS. `command` desactiva `sql_mode` y usa `mysql_native_password`.

**Propuesta** No publicar MySQL fuera de la red de compose; usar secretos; habilitar TLS en el
reverse proxy; no desactivar `sql_mode`.

---

## M-BE-24 — `TimeZoneInfo.ClearCachedData()` global

**Estado:** `hecho` (T3.4, 2026-12-23) — `Utils/ArgentinaTime.cs` resuelve `Now`/`Today` con la
zona `America/Argentina/Buenos_Aires` y el `TimeProvider` inyectado; `Program.cs` registra
`TimeProvider.System` y ya no limpia la caché global. `CierreCajaRepository`,
`MovimientoCajaRepository`, `PacienteRepository`, `TurnoRepository`, `PacienteServices` y
`ExcelServices` reciben `TimeProvider` (con valor por defecto para llamadores previos);
`DateTime.UtcNow` de auditoría se conserva. Pruebas de límite de medianoche en
`ArgentinaTimeTests`, `ArgentinaTimeBoundaryTests` y `ConfigurationLayoutTests`.
Verificación independiente (ítem 1): **S4 cumplido**, sin bloqueos.

`Program.cs:39-41` limpia la caché de zonas horarias del proceso para fijar Argentina.

**Propuesta** No modificar la caché global; usar `TimeProvider`/`DateTimeOffset` con la zona
explícita y `DateTime.UtcNow` en persistencia (relacionado con M-BE-05).

---

## M-FE-13 - Assets sin optimizar

**Estado:** `hecho` (T3.5, 2026-12-23) — el logo pasa de `src/assets/logo-chm.png` (626 kB) a
`public/logo-chm.webp` (44,9 kB, 1054×1492); `index.html` lo referencia como
`rel="icon" type="image/webp" href="/logo-chm.webp"` y la prueba `src/assets.test.ts` fija
formato, tamaño (< 100 kB), referencia y ausencia del PNG anterior. El resto de los assets de
`src/assets/` (67 archivos, máx. 64 kB `Error.svg`) se mantiene.

`src/assets/logo-chm.png` pesa **626,26 kB** y llega al bundle como asset. Hay 68 archivos en
`assets/`.

**Propuesta** Comprimir a WebP/AVIF, generar `srcset` y mover imágenes grandes a `public/`.

---

## M-FE-14 — Estados de carga y vacío heterogéneos

**Estado:** `hecho` (T3.6, 2026-12-23) — `LoadingState`, `EmptyState` y `ErrorState`
(`src/components/common/`) y `useAsync` (`src/hooks/useAsync.ts`, con `data/loading/error/retry`)
reemplazan los indicadores locales de `Usuarios`, `Empleados`, `EditarUsuario`, `EditarPaciente`,
`PerfilPaciente` y `useCargarPaciente`/`useCargarDatosUsuarios`; `pages/common/Loading.tsx` queda
como envoltorio de `LoadingState`. Pruebas nuevas de los tres componentes y del hook (9 casos).

Cada hook maneja `loading` a su manera (o no lo maneja); no hay componente común de skeleton,
estado vacío ni reintento.

**Propuesta** Componentes `LoadingState`, `EmptyState`, `ErrorState` reutilizables y un hook
`useAsync` común (o adoptar React Query, que resuelve caché, reintentos y estados).

---

# Hoja de ruta sugerida

### Fase 0 — Contención de seguridad (1–2 días)

1. M-SEC-04: rotar y sacar secretos del repo.
2. M-BE-02: eliminar `consultarpass` y su uso en el frontend. ✅ (T0.5)
3. M-BE-03: hashear contraseñas con BCrypt + migración.
4. M-BE-01 + M-BE-05: `[Authorize]` por defecto, `Authorization` desde el frontend,
   `AuthRole` reemplazado por políticas.

> El diseño detallado de esta fase —cookie `HttpOnly`, BCrypt, políticas por capacidad, same-origin,
> migración dual y criterios de aceptación— está en
> [ADR-001](./adr/ADR-001-autenticacion-y-autorizacion.md).

> Sin esta fase, cualquier mejora funcional se construye sobre un API abierto.

### Fase 1 — Estabilización (1 sprint)

5. M-BE-06 (`NullReferenceException` + `.Result`).
6. M-BE-20 y M-BE-09: tests portables y proyecto de tests separado.
7. M-FE-05 y M-FE-06: dos bugs de arranque/sesión de bajo costo.
8. M-FE-03 + M-BE-12: manejo de errores consistente en ambos lados.
9. M-FE-01: CI con build + tests de ambos proyectos.

### Fase 2 — Rendimiento y mantenibilidad (2–3 sprints)

10. M-FE-02 + M-FE-12: bundle, code splitting y deduplicación de React.
11. M-BE-10 + M-FE-04: paginación y eliminación de N+1.
12. M-BE-08: despliegue reproducible con migraciones.
13. M-FE-07 + M-FE-11: cliente HTTP tipado y descomposición de componentes grandes.

### Fase 3 — Endurecimiento continuo

14. M-BE-13, M-BE-14, M-BE-16: rate limiting, CORS cerrado, comparación constante.
15. M-FE-09, M-FE-10, M-FE-13: sesión, librerías y assets.
16. M-BE-17…M-BE-24 y M-FE-14: pulido.

---

## Nota sobre el estado del árbol

Al momento del análisis, `AGENTS.md` y `opencode.json` aparecen **eliminados sin commitear**
(`git status`: ` D AGENTS.md`, ` D opencode.json`). Conviene decidir si esa eliminación es
intencional antes de abrir el próximo PR.
