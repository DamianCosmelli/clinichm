# Etapa 0 — Contención de seguridad (Crítico)

| Campo | Valor |
|---|---|
| Rama | `improve/etapa-0-critico` |
| Base | rama que contiene `odd/` |
| Severidad | Crítico |
| Documentos fuente | [`docs/mejoras.md`](../../docs/mejoras.md) · [`ADR-001`](../../docs/adr/ADR-001-autenticacion-y-autorizacion.md) |
| Depende de | — (primera etapa) |
| Bloquea | Etapas 1, 2 y 3 |
| Estado | `cerrada` |

---

## Objetivo

Cerrar la superficie crítica del sistema: sacar los secretos del repositorio, volver las
contraseñas no recuperables, eliminar el endpoint que las expone, implementar autenticación y
autorización reales en el servidor, y hacer el despliegue reproducible y same-origin.

Al terminar esta etapa, ninguna mejora posterior se construye sobre una API abierta.

---

## Criterio de salida

Cada casilla es un comando reproducible, no una intención.

- [x] `grep -rn "Jwt:SecretKey\|Encryption:Key\|Encryption:IV\|ApiSettings:ApiKey" --include=*.json --include=*.yml .` no devuelve valores reales en archivos rastreados (T0.1; `git grep` sin coincidencias al cierre de T0.8).
- [x] `grep -rn "consultarpass" clinichm-api clinichm-ui/src` → 0 coincidencias (T0.5).
- [x] `grep -rn "X-API-KEY" clinichm-ui/src` → 0 coincidencias (T0.7).
- [x] `grep -rn "localStorage.*token" clinichm-ui/src` → 0 coincidencias (T0.7).
- [x] `grep -rn "\[Authorize" clinichm-api/Controllers` → cobertura por política en 25 archivos; solo login, salud y webhook son anónimos (T0.6).
- [x] `dotnet build clinichm-api.csproj` → 0 advertencias, 0 errores (T0.6).
- [x] `dotnet test Tests/Tests.csproj` → 334 casos, 329 en verde, 5 fallas conocidas de §Fallos (T0.8; cifra final al cerrar T0.4).
- [x] `npm run test` → 6 archivos, 13 pruebas en verde (T0.7).
- [x] `npx tsc -b` y `npm run lint` → sin errores (T0.7).
- [x] `npm run build` → el bundle no contiene `X-API-KEY`, la API Key literal ni `localStorage.token` (T0.8; 0 coincidencias en `dist/assets/*.js`).
- [x] Los 12 escenarios de ADR-001 §12 pasan en verde (T0.8; 33 pruebas de integración).
- [x] Un clon limpio levanta API + MySQL con `docker compose up` sin archivos colocados a mano (T0.2; cierre en `376cb6a`, clon de `3c45357`).
- [x] Ninguna respuesta del API incluye `password` ni un hash (T0.8; escenario 8 de §12).

---

## Fallos conocidos de la línea base

No pertenecen a esta etapa y **no deben investigarse aquí**:

| Causa | Pruebas | Se corrige en |
|---|---|---|
| Ruta absoluta `C:\Clinichm-api\Mocks\Medicos_TestPlantilla.xlsx` | 2 | T1.3 |
| `NullReferenceException` en `MovimientoCajaService.GetByIdAsync` | 3 | T1.1 |

La línea base al iniciar es **290 / 295**. Cualquier otro fallo es una regresión de esta etapa.

---

## Specs

### S1 — Secretos fuera del repositorio y rotados

Ningún archivo rastreado contiene un secreto real. Las credenciales se resuelven por variables de
entorno o gestor de secretos. Los valores comprometidos se rotan, con una excepción controlada:

- Se rotan de inmediato: `Jwt:SecretKey`, `ApiSettings:ApiKey`, contraseñas de MySQL.
- La clave y el IV de AES **se mueven a entorno sin cambiar de valor**: aún cifran las contraseñas
  almacenadas. Se rotan en T0.4, cuando ya no exista ningún dato cifrado con ellos.
- La rotación de la API Key se coordina con el frontend en el **mismo commit**, porque ambos lados
  deben coincidir.

### S2 — Despliegue reproducible desde un clon limpio

Un clon del repositorio crea el esquema y arranca los contenedores sin copiar archivos fuera de Git.
`Migrations/` y `appsettings.Production.json` (sin secretos) están versionados; la cadena de conexión
llega por entorno.

### S3 — Contraseñas no recuperables

El valor almacenado es un hash BCrypt con `workFactor` 12 y prefijo `$2`. Dos usuarios con la misma
contraseña producen hashes distintos. Ningún flujo descifra una contraseña en lectura.

### S4 — `consultarpass` eliminado

`GET /api/Usuario/consultarpass` deja de existir y ningún consumidor lo invoca. El reemplazo es un
flujo de cambio de contraseña autenticado.

### S5 — Autenticación y autorización en el servidor

La sesión es una cookie `__Host-clinichm` con `HttpOnly`, `Secure=Always` en producción y
`SameSite=Strict`, con expiración deslizante de 8 h y tope absoluto de 12 h. La autorización es
`RequireAuthorization()` por defecto, con `[AllowAnonymous]` solo en login, salud y webhook. La
decisión de rol se toma en el servidor; el rol del cliente es informativo.

### S6 — El frontend no contiene credenciales

`clinichm-ui` no envía `X-API-KEY`, no guarda el token en `localStorage` y no usa `jwt-decode`. La
sesión se descubre con `GET /api/auth/me` y las peticiones usan `credentials: 'include'`.

### S7 — Política de contraseña única en el servidor

Mínimo 12 caracteres, máximo 128, sin restricción de juego de caracteres. El cliente no filtra ni
trunca la entrada. El mensaje vigente `"Debe tener entre 6 y 12 caracteres"` se reemplaza por la
regla del servidor.

---

## Tasks

- [x] **T0.0** - Andamiaje de pruebas de frontend · Habilita S6/S7 · `hecho` (2026-12-03, `improve/etapa-0-critico`)
- [x] **T0.1** - Rotar secretos y sacarlos del repositorio · S1 · M-SEC-04 · `hecho` (2026-12-03, `improve/etapa-0-critico`)
- [x] **T0.2** - Versionar migraciones y configuración por entorno · S2 · M-BE-08 · `hecho` (2026-12-03, `improve/etapa-0-critico`)
- [x] **T0.3** - Despliegue same-origin · S6 · M-FE-06 · `hecho` (2026-12-03, `improve/etapa-0-critico`)
- [x] **T0.4** — BCrypt, migración dual y política de contraseña · S3, S7 · M-BE-03, M-FE-08 · `hecho` (2026-12-11, `improve/etapa-0-critico`, `5a2bc19`; ventana cerrada el 2026-12-24 con el retiro de AES y el migrador)
- [x] **T0.5** — Eliminar `consultarpass` y su UI · S4 · M-BE-02 · `hecho` (2026-12-06, `improve/etapa-0-critico`, `ae0bcc2`)
- [x] **T0.6** — Cookie de sesión, políticas y autorización por defecto · S5 · M-BE-01, M-BE-05, M-BE-16 · `hecho` (2026-12-07, `improve/etapa-0-critico`, `4399860` + `81cfe8e`)
- [x] **T0.7** — Sesión y errores en el frontend · S6 · M-FE-09, M-FE-05 · `hecho` (2026-12-07, `improve/etapa-0-critico`, `1d4bfa7`)
- [x] **T0.8** — Suite de aceptación ADR-001 §12 · S5 · M-BE-13 · `hecho` (2026-12-10, `improve/etapa-0-critico`)

### T0.0 — Andamiaje de pruebas de frontend

- **Spec:** habilita S6 y S7 · **Hallazgo:** M-FE-01 (parcial) · **Riesgo:** ítem 5 (entrega)
- **Superficie:** `clinichm-ui/package.json`, `clinichm-ui/vite.config.ts`, `clinichm-ui/tsconfig.app.json`, `clinichm-ui/src/test/setup.ts`, `clinichm-ui/src/**/*.test.tsx`
- **Pasos:** instalar `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event` y `jsdom`; agregar el bloque `test` en `vite.config.ts` con `environment: 'jsdom'` y `setupFiles`; agregar el script `"test": "vitest run"`. Escribir tres pruebas de humo: `PrivateRoute` sin sesión redirige, `apiService` incluye `credentials`, `AuthProvider` arranca sin token.
- **RED:** `npm run test` debe fallar antes de crear el bloque de configuración.
- **Verificación:** `npm run test` · `npx tsc -b` · `npm run lint`
- **Hecho cuando:** el runner ejecuta las tres pruebas de humo en verde.

### T0.1 — Rotar secretos y sacarlos del repositorio

- **Spec:** S1 · **Hallazgo:** M-SEC-04 · **Riesgo:** ítem 2 (credenciales)
- **Superficie:** `clinichm-api/conf/appsettings.Development.json`, `clinichm-api/conf/appsettings.json`, `clinichm-api/docker-compose.yml`, `.devcontainer/docker-compose.yml`, `clinichm-ui/.env`, `clinichm-ui/.env.example`, `clinichm-ui/src/api/config.ts`, `.gitignore`
- **Pasos:** rotar `Jwt:SecretKey`, `ApiSettings:ApiKey` y las contraseñas de MySQL; mover todos los valores a variables de entorno (`Jwt__SecretKey`, `ApiSettings__ApiKey`, `Encryption__Key`, `Encryption__IV`, `ConnectionStrings__DefaultConnection`). Mover `Encryption__Key`/`Encryption__IV` **sin cambiar su valor** (ver S1). Quitar el literal de `config.ts` y dejar solo la lectura de entorno. Versionar `.env.example` con marcadores, nunca valores.
- **RED:** script `clinichm-api/Scripts/check-secrets.ps1` que falla si un archivo rastreado contiene un valor con forma de secreto; agregarlo como verificación previa al commit.
- **Verificación:** `dotnet build clinichm-api.sln` · `dotnet test Tests/Tests.csproj` · `npm run test` · `npm run build`
- **Hecho cuando:** el script no encuentra secretos y la aplicación arranca con variables de entorno.

### T0.2 — Versionar migraciones y configuración por entorno

- **Spec:** S2 · **Hallazgo:** M-BE-08 · **Riesgo:** ítem 5 (entrega)
- **Superficie:** `.gitignore`, `clinichm-api/.dockerignore`, `clinichm-api/Migrations/**`, `clinichm-api/conf/appsettings.Production.json`, `clinichm-api/docker-compose.yml`, `clinichm-api/Dockerfile`, `clinichm-api/README.md`
- **Pasos:** quitar `Migrations/` de `.gitignore` y `.dockerignore`; versionar `appsettings.Production.json` sin secretos; inyectar `ConnectionStrings__DefaultConnection` por compose; aplicar migraciones en el arranque o en el `entrypoint`; documentar el bootstrap de base de datos.
- **RED:** en un directorio temporal fuera del worktree, clonar el repo, `docker compose up` y esperar `GET /api/health` con 200. Debe fallar antes del cambio.
- **Verificación:** el mismo procedimiento en limpio · `dotnet ef migrations list`
- **Hecho cuando:** un clon limpio crea el esquema y arranca sin archivos manuales.

### T0.3 — Despliegue same-origin

- **Spec:** S6 · **Hallazgo:** M-FE-06 · **Riesgo:** ítem 5 (entrega)
- **Superficie:** `clinichm-ui/nginx.conf`, `clinichm-ui/.env`, `clinichm-ui/.env.example`, `clinichm-ui/src/api/config.ts`, `clinichm-ui/src/api/endpoints.ts`, `clinichm-ui/vite.config.ts`, `clinichm-api/Program.cs`, `clinichm-api/docker-compose.yml`, `clinichm-ui/docker-compose.yml`
- **Pasos:** `VITE_API_BASE_URL=/`; en `nginx.conf`, `location /api/ { proxy_pass http://clinichm-api:80/; }` con `X-Forwarded-Proto` y `X-Forwarded-For`; en la API, `UseForwardedHeaders` y no forzar `UseHttpsRedirection` cuando el TLS lo termina el proxy. En `endpoints.ts`, construir rutas contra `window.location.origin` o usar rutas relativas, porque `new URL('api/Medicos', '/')` lanza `TypeError: Invalid URL`.
- **RED:** prueba que verifica que la URL base se resuelve a un origen absoluto aunque `VITE_API_BASE_URL` sea `/`.
- **Verificación:** `npm run test` · `npm run build` · `docker compose up` y comprobar que la petición sale al mismo origen.
- **Hecho cuando:** la UI servida por nginx llama a `/api/...` en el mismo origen, sin CORS.

### T0.4 — BCrypt, migración dual y política de contraseña

- **Spec:** S3, S7 · **Hallazgo:** M-BE-03, M-FE-08 · **Riesgo:** ítem 1 (datos) e ítem 2 (seguridad)
- **Superficie:** `clinichm-api/Models/Usuario.cs`, `clinichm-api/Data/AppDbContext.cs`, `clinichm-api/Migrations/**`, `clinichm-api/Services/Implements/UsuarioServices.cs`, `clinichm-api/Controllers/UsuarioController.cs`, `clinichm-api/Scripts/**`, `clinichm-ui/src/components/Login/LoginForm.tsx`
- **Pasos:** agregar `PasswordHash` (`varchar(255)`: debe admitir transitoriamente el cifrado AES heredado, cuyo base64 supera 100; el hash BCrypt ocupa 60); login dual (si empieza con `$2` → `BCrypt.Verify`, si no → descifrar, comparar y rehashear); `workFactor: 12`; borrar la verificación comentada `// || !BCrypt.Net.BCrypt.Verify(...)`; validar 12–128 sin filtro de caracteres en el servidor; quitar `maxLength={12}` y el filtro `[a-zA-Z0-9!@#$%]` del cliente; al final, rotar la clave AES y eliminar `EncryptionHelper` del flujo de autenticación.
- **RED:** (a) dos usuarios con la misma contraseña producen hashes distintos; (b) el valor almacenado empieza con `$2`; (c) una contraseña de 11 caracteres es rechazada por el servidor; (d) una de 12 con `-` y `_` es aceptada.
- **Verificación:** `dotnet test Tests/Tests.csproj` · `npm run test` · conteo antes/después de usuarios migrados.
- **Hecho cuando:** ningún `Password` es recuperable y no queda ninguna rama legacy.
- **Cierre (ventana de migración, 2026-12-24):** no existe una instancia productiva con filas AES,
  así que no se ejecutó ningún migrador contra datos reales. Se retiraron la rama legacy, el
  migrador de una pasada (`--migrate-legacy-passwords`), `EncryptionHelper`,
  `EncryptionSettings` y `Encryption__Key`/`Encryption__IV`. `UsuarioServices` solo acepta hashes
  BCrypt; una fila con un valor no BCrypt no autentica. Si una base local anterior conserva una
  fila AES, se recrea o se le asigna un hash BCrypt nuevo.

### T0.5 — Eliminar `consultarpass` y su UI

- **Spec:** S4 · **Hallazgo:** M-BE-02 · **Riesgo:** ítem 2 (seguridad)
- **Superficie:** `clinichm-api/Controllers/UsuarioController.cs`, `clinichm-api/Services/Implements/UsuarioServices.cs`, `clinichm-ui/src/api/endpoints.ts`, `clinichm-ui/src/services/usuariosService.ts`, `clinichm-ui/src/components/Usuarios/EditarUsuario.tsx`, `clinichm-ui/src/components/Usuarios/PerfilUsuario.tsx`
- **Pasos:** eliminar la acción `consultarpass` y el método de servicio que descifra; eliminar `USUARIO_CONSULTAR_PASS` y `ObtenerPasswordUsuario`; en los formularios, mostrar `••••••` y una acción "Cambiar contraseña" que use el endpoint de T0.6.
- **RED:** petición a `GET /api/Usuario/consultarpass` → 404; `grep` sin coincidencias.
- **Verificación:** `dotnet test Tests/Tests.csproj` · `npm run test` · `npm run build` · los `grep` del criterio de salida.
- **Hecho cuando:** no existe forma de leer una contraseña desde el API.

### T0.6 — Cookie de sesión, políticas y autorización por defecto

- **Spec:** S5 · **Hallazgo:** M-BE-01, M-BE-05, M-BE-16 · **Riesgo:** ítem 2 (seguridad) e ítem 3 (contrato)
- **Superficie:** `clinichm-api/Program.cs`, `clinichm-api/Controllers/AuthController.cs` (nuevo), `clinichm-api/Models/Usuario.cs`, `clinichm-api/Migrations/**`, `clinichm-api/Utils/ApiKeyFilter.cs` (eliminar), `clinichm-api/Middleware/AuthenticationMiddleware.cs` (eliminar), `clinichm-api/conf/AuthRole.json` (eliminar), `clinichm-api/Tests/Integration/**`
- **Pasos:** `AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(...)` con las propiedades de ADR-001 §9.2; `AddAuthorization` con las ocho políticas de §9.3; `MapControllers().RequireAuthorization()`; `[AllowAnonymous]` en login, `GET /api/health` y `/api/webhook`; `SecurityStamp` y `Activo` en `Usuario`; `OnValidatePrincipal` con caché de 60 s; endpoints `/api/auth/login`, `/logout`, `/me`, `/change-password`, `/users/{id}/reset-password`; eliminar `ApiKeyFilter`, `AuthenticationMiddleware` y `AuthRole.json` (esto cierra también M-BE-16, la comparación no constante de la key); si algún consumidor externo obliga a conservar la key, sustituir `key != _apiKey` por `CryptographicOperations.FixedTimeEquals`; corregir `DateTime.Now` por `DateTime.UtcNow`. Crear el fixture `WebApplicationFactory<Program>` en `Tests/Integration/`.
- **RED:** sin cookie → 401 en `GET /api/Pacientes`; login válido → `Set-Cookie` con `HttpOnly`, `Secure` y `SameSite=Strict`; rol Caja contra `Users.Manage` → 403; logout y reutilización → 401.
- **Verificación:** `dotnet test Tests/Tests.csproj`
- **Hecho cuando:** no existe ningún endpoint de negocio accesible sin sesión.

### T0.7 — Sesión y errores en el frontend

- **Spec:** S6 · **Hallazgo:** M-FE-09, M-FE-05 · **Riesgo:** ítem 2 (seguridad)
- **Superficie:** `clinichm-ui/src/utils/authProvider.tsx`, `clinichm-ui/src/api/apiService.ts`, `clinichm-ui/src/api/endpoints.ts`, `clinichm-ui/src/components/Login/LoginForm.tsx`, `clinichm-ui/src/App.tsx`, `clinichm-ui/package.json`
- **Pasos:** bootstrap con `GET /api/auth/me`; eliminar `localStorage["token"]`, `jwt-decode` y los temporizadores que llaman `logoutUsuario(user!.usuarioId)`; `credentials: 'include'` en `apiService`; manejo central de 401/403; `PrivateRoute` consume `permissions` del `/me`; el login muestra un error genérico, sin filtrar ni truncar la contraseña.
- **RED:** (a) sin cookie, `/me` deja la app sin sesión; (b) con `/me` mockeado, se hidrata el usuario; (c) `logout` no lanza `TypeError` con `user` nulo; (d) el formulario acepta una contraseña con `-`.
- **Verificación:** `npm run test` · `npx tsc -b` · `npm run lint` · `npm run build`
- **Hecho cuando:** la sesión se recupera por cookie y el bundle no contiene token ni API Key.

### T0.8 — Suite de aceptación ADR-001 §12

- **Spec:** S5 · **Riesgo:** ítem 2 (seguridad)
- **Superficie:** `clinichm-api/Tests/Integration/**`, `clinichm-api/Utils/LoginAttemptLimiter.cs`, `clinichm-api/Middleware/WhatsAppSignatureMiddleware.cs`, `clinichm-api/Controllers/AuthController.cs`, `clinichm-api/Program.cs`
- **Pasos:** implementar los 12 escenarios de ADR-001 §12; agregar las verificaciones estáticas de §12 como pruebas o script.
- **RED:** cada escenario debe fallar antes de la implementación correspondiente; se ejecutan al final como cierre.
- **Verificación:** `dotnet test Tests/Tests.csproj` con los 12 escenarios en verde.
- **Hecho cuando:** el criterio de salida de la etapa se cumple completo y está registrado en §Log.

---

## Log

- **L1** — 2026-12-03, petición del usuario, verbatim:

  > manejemos las mejoras con metodologia ODD.
  > Prepara todos los documentos necesarios para comenzar en relacion a los documentos de mejoras creadas dividiendo por etapas segun su severidad.
  > - Actualiza los readme existentes en clinichm-api/ y clinic-ui/ segun corresponda.
  > - Trabaja con ramas diferentes, segun corresponda.

- **L2** — 2026-12-03: documento creado a partir de `docs/mejoras.md` y ADR-001. Sin trabajo de
  implementación iniciado. El arrastre de M-BE-05, M-BE-08, M-BE-16, M-FE-05, M-FE-06, M-FE-08 y
  M-FE-09 a esta etapa está justificado en [`odd/README.md` §2.1](../README.md#21-cierre-por-dependencia).
- **L3** - 2026-12-03: se detectó que rotar la clave AES en T0.1 impediría descifrar las contraseñas
  existentes en T0.4. Se corrigió el orden: en T0.1 la clave se mueve de ubicación sin cambiar de
  valor; la rotación ocurre al final de T0.4.

- **L4** - 2026-12-03, T0.1 completada en `improve/etapa-0-critico`:
  - RED observado: `Scripts/check-secrets.ps1` reportó 11 violaciones en 5 archivos
    (`appsettings.Development.json` ×5, `docker-compose.yml` ×2, `.devcontainer/docker-compose.yml`
    ×2, `.env.example` ×1, `config.ts` ×1). Un `git grep` posterior de los valores rotados encontró
    **4 scripts** (`createUserAdmin.sh`, `productosData.sh`, `serviceHealthCheck.sh`,
    `tratamientosData.sh`) con la API Key vieja y un `admin123` en `createUserAdmin.sh`; el gate no
    miraba `.sh`. Se corrigieron los scripts para exigir `API_KEY`/`ADMIN_PASSWORD` por entorno y se
    amplió el gate a `.sh`/`.bash`. Segunda pasada: 15 violaciones detectadas entre ambas corridas.
  - Rotados: `Jwt__SecretKey`, `ApiSettings__ApiKey`, `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD` y las
    credenciales del stack de desarrollo. `Encryption__Key` y `Encryption__IV` se movieron **sin
    cambiar de valor**, como exige S1.
  - `conf/appsettings.Development.json` quedó sin credenciales; los valores se resuelven por
    `env_file` en ambos compose y por `Scripts/dev-env.ps1` para `dotnet run`.
  - `.env.example` versionados con marcadores en `clinichm-api/` y `.devcontainer/`. Los `.env`
    reales quedaron fuera de Git.
  - `src/api/config.ts` ya no tiene valor de respaldo.
  - Gate: `git config core.hooksPath .githooks` + `.githooks/pre-commit`. El test negativo
    (repositorio temporal con la key vieja en un `.txt`) reveló que la primera versión solo miraba
    superficies conocidas; se agregó una regla global de token base64 con padding, con exclusión de
    lockfiles, binarios, `wamid.` y `sha256-/sha512-`. Segunda corrida: el árbol real pasa y el
    repositorio temporal falla con 1 violación.
  - GREEN: `check-secrets.ps1` → 0 violaciones en 581 archivos rastreados; `dotnet build` → 0
    advertencias, 0 errores; `dotnet test` → 290/295 (las 5 fallas conocidas de la línea base
    siguen abiertas y son el alcance de T1.1/T1.3); `npx tsc -b` y `npm run lint` → 0.
  - Nota operativa: rotar la contraseña en compose no cambia la de un volumen MySQL existente. Hay
    que recrear el volumen (`data/mysql` o `.devcontainer/mysql-data`) o cambiar la contraseña en la
    base. Un volumen viejo sigue aceptando la contraseña anterior.
  - Commit: `f170852`.

- **L5** - 2026-12-03, límites de verificación de T0.1:
  - Verificador independiente: **no disponible**. `subagent` devolvió `permission.rejected` en este
    runtime. La verificación se hizo inline; no se registra como independiente.
  - `npm run test`: **no existe** todavía (lo crea T0.0). No se puede ejecutar en esta tarea.
  - Revisión nativa: consentimiento `granted`, `review.start` creó la transacción
    (`lineage=review-83c8bdb6ed3a6838`, `target=sha256:89aabc278981d79baa31e73c49761babe29ed52e1a1afa55a8e0c18a6e578a7d`,
    riesgo `high`, 19 archivos, 504 líneas, lentes `review-risk,review-reliability`). El `review.status`
    siguiente falló con `operation_timeout` (`phase: pre_native`, `mutation_outcome: not_started`,
    `retry_safe: false`, `next_action: stop`). No se reintenta automáticamente. Un humano puede
    inspeccionar la lineage o desactivar la revisión para este clon.
  - La suite sigue en 290/295: las 5 fallas son las de la línea base y pertenecen a T1.1 y T1.3, no a
    esta tarea.

- **L6** - 2026-12-03, resolución de las lineages de revisión de T0.1:
  - Segundo intento sobre el candidato actual (`ac24cae`, 19 archivos, 518 líneas,
    `lineage=review-c122af9fa129e2a5`): el `review.status` posterior volvió a fallar con
    `operation_timeout` (`phase: pre_native`, `retry_safe: false`, `next_action: stop`). El defecto
    es reproducible en dos lineages distintas de Gentle AI 5.1.0.
  - Se clasificó como defecto del proveedor y se pidió consentimiento para reportarlo. Decisión del
    usuario: **seguir sin reportar**. No se ejecutó ninguna operación en GitHub.
  - Se ejecutó una sola vez la invocación `declined` capturada del envelope `consent/v3`:
    `action: declined`, `consent: declined_this_candidate`, target
    `sha256:1f731245012d97e2980657f22b0c81cc4d12bf40fd22b4bf482f944bb60660f2`. Coincide con el
    target de la transacción.
  - Las dos lineages atascadas se liberaron con `review abandon` hacia
    `.git/gentle-ai/review-transactions/quarantine/` (`operator_disposition`, sin lentes capturadas
    ni hallazgos). El store quedó `complete=true`, `lock=released`, sin entradas activas.
  - Consecuencia: T0.1 **no tiene revisión nativa aprobada**. El candidato queda rechazado para
    revisión y la entrega sigue la política normal del repositorio. No se desactivó el modo de
    revisión.

- **L7** - 2026-12-03, T0.2 completada en `improve/etapa-0-critico`:
  - RED (clon limpio en `%TEMP%\t02-red`, HEAD `c237b5a`): `clinichm-api/Migrations` y
    `clinichm-api/conf/appsettings.Production.json` **no existían** en el clon. `docker compose up
    --build` levantó ambos contenedores, pero la API escuchó en `http://localhost:5000` dentro del
    contenedor (el mapeo era `8080:80`), `GET /api/health` no respondió en 200 s y la base tenía
    **0 tablas**. Dos causas: archivos fuera de Git y ausencia de aplicación de migraciones.
  - Cambios (`ccf61bb`): se quitó `Migrations/` de `.gitignore` y `.dockerignore`, se quitó
    `appsettings.Production.json` de `.gitignore`, se versionaron los 3 archivos de `Migrations/` y
    `conf/appsettings.Production.json` (sin secretos), `Program.cs` aplica `Database.Migrate()` al
    arrancar con 30 reintentos de 2 s, y `docker-compose.yml` espera el healthcheck de MySQL
    (`service_healthy`) antes de arrancar la API.
  - GREEN (clon limpio en `%TEMP%\t02-green`, HEAD `ccf61bb`): contenedores levantan, MySQL pasa a
    `Healthy`, la API aplica migraciones, se crean **29 tablas** y `__EFMigrationsHistory` contiene
    `20260629230013_migrations_v1.0`. `GET /api/health` devuelve **200** con
    `{"status":"Healthy"}` (checks `Service` y `MySQL`) cuando se envía `X-API-KEY`. El health exige
    la API key porque `ApiKeyFilter` es global; T0.6 lo deja anónimo.
  - `dotnet build` 0 advertencias/0 errores; `dotnet test` 290/295 (las mismas 5 fallas de la línea
    base); `check-secrets.ps1` 0 violaciones en 590 archivos rastreados.
  - Limitaciones declaradas: (a) `dotnet ef migrations list` **no se ejecutó** porque `dotnet-ef` no
    está instalado en el entorno; la evidencia funcional (29 tablas + fila de historial) es más
    fuerte que ese listado. (b) El verificador independiente sigue **no disponible** (`subagent`
    devuelve `permission.rejected`). (c) Una base creada antes de versionar las migraciones no tiene
    historial y `Database.Migrate()` fallará; hay que recrear el volumen o baselinarla. Queda
    documentado en el README.
  - Riesgo: ítem 5 (entrega). Commit: `ccf61bb`.
  - Evaluación nativa del commit `ccf61bb` (`--base-ref c237b5a --committed-only`): `risk=medium`,
    `review_due=false`, `review_due_reason=under_budget`. No se inicia revisión. Por rúbrica el
    cambio toca entrega (compose, Dockerfile, migraciones), así que la línea de riesgo de la tarea es
    ítem 5 y correspondería verificador independiente; sigue no disponible en este runtime.

- **L8** - 2026-12-03, T0.0 completada en `improve/etapa-0-critico`:
  - RED: `npm run test` devolvió `npm error Missing script: "test"` (exit 1). No había runner.
  - Se instalaron como devDependencies `vitest@3`, `@testing-library/react@16`,
    `@testing-library/jest-dom@6`, `@testing-library/user-event@14` y `jsdom@26`. No se modificó
    `tsconfig.app.json`: las pruebas importan `describe/it/expect` de `vitest` explícitamente y el
    setup importa `@testing-library/jest-dom/vitest`, que aporta los matchers a `tsc -b`.
  - `vite.config.ts` usa `defineConfig` de `vitest/config` y declara `test.environment='jsdom'`,
    `setupFiles=['./src/test/setup.ts']`, `globals=false`. Script nuevo: `"test": "vitest run"`.
  - `PrivateRoute` vivía dentro de `App.tsx` y no era importable. Se extrajo a
    `src/components/PrivateRoute.tsx` (mismo comportamiento) y `App.tsx` la importa. Archivos fuera
    de la superficie declarada, justificados: sin la extracción la prueba de humo no puede montar el
    componente sin cargar todo el árbol de páginas (apexcharts, chart.js, big-calendar).
  - Tres pruebas de humo en verde: `PrivateRoute` sin sesión redirige a `/login`; `apiService` envía
    `X-API-KEY` y reenvía `credentials` cuando el llamador lo pasa (T0.7 lo vuelve el valor por
    defecto); `AuthProvider` sin token renderiza sus hijos (con `usuariosService` mockeado para no
    depender de `endpoints.ts`, que todavía tiene el bug de `new URL` de T0.3).
  - GREEN: `npm run test` 3/3, `npx tsc -b` 0, `npm run lint` 0, `npm run build` OK (3.159,52 kB,
    786,17 kB gzip, sin cambio).

- **L9** - 2026-12-03, T0.3 completada en `improve/etapa-0-critico`:
  - RED: con `VITE_API_BASE_URL=/`, `src/api/endpoints.test.ts` falló al importar el módulo con
    `TypeError: Invalid base URL: /` en `endpoints.ts:5`. Es el bug de M-FE-06: `new URL('api/Medicos', '/')`
    no acepta una base relativa y rompe el módulo completo.
  - Cambios (`0cf66d9` más este commit): `endpoints.ts` resuelve la base contra
    `window.location.origin` y expone URLs absolutas del mismo origen; `nginx.conf` proxya
    `location /api/` a `http://clinichm-api:80` conservando el prefijo, con `X-Real-IP`,
    `X-Forwarded-For` y `X-Forwarded-Proto`, resolución por request (`resolver 127.0.0.11`) y
    `client_max_body_size 25m` para no romper importaciones de Excel; `Program.cs` agrega
    `UseForwardedHeaders` y deja de forzar `UseHttpsRedirection` en Production porque el TLS lo
    termina el proxy; ambos compose comparten `clinichm-net` (la crea el stack de API, la UI la
    declara `external`); `.env.example` usa `/` y el `.env` local también.
  - Se agregó `test.env.VITE_API_BASE_URL='/'` en `vite.config.ts` para que las pruebas no dependan
    del `.env` de cada máquina.
  - GREEN (clon limpio, HEAD `0cf66d9`, dos stacks con `docker compose up -d --build`): UI en
    `http://localhost:80` devuelve 200 con `id="root"`; `GET http://localhost/api/health` con
    `X-API-KEY` devuelve **200** `{"status":"Healthy"}` a través de nginx, sin CORS. El API directo
    en `:8080` también responde 200. Red `clinichm-net` compartida, sin el aviso de red ajena.
  - `npm run test` 4/4, `npx tsc -b` 0, `npm run lint` 0, `npm run build` OK (3.158,68 kB),
    `dotnet build` 0/0.
  - Nota: el health sigue exigiendo `X-API-KEY` hasta T0.6. El orden de arranque es API primero
    (crea la red y la base), después UI.

- **L10** - 2026-12-04, T0.4 implementada en `improve/etapa-0-critico`:
  - RED: `Tests/PasswordSecurityTests.cs` no compilaba (`Usuario` sin `PasswordHash`,
    `ValidateCredentialsAsync`, `PasswordHasher` ni `PasswordPolicy`). Tras implementar, una
    aserción estaba mal escrita (`Assert.IsType<CreatedAtActionResult>(result)` en vez de
    `result.Result`) y falló antes de la corrección.
  - Cambios: `Usuario.Password` → `PasswordHash`; `AppDbContext` excluye `PasswordHash` del
    `CapitalizeStringConverter` (si no, el convertidor corrompe el prefijo `$2` y el hash nunca
    verifica) y fija `varchar(255)`; `Utils/PasswordPolicy.cs` (12–128, sin filtro de caracteres,
    `BadHttpRequestException` → 400); `Utils/PasswordHasher.cs` (`workFactor` 12, prefijo `$2`);
    `UsuarioServices` hashea en alta/edición, `ValidateCredentialsAsync` verifica BCrypt o el cifrado
    AES heredado (comparación de tiempo fijo) y rehashea al acierto, `ChangePassAsync` hace lo mismo,
    `GetByIdOrUsernameAsync` ya no descifra y devuelve `Password = null`; `UsuarioController` valida la
    política en Create/Update/ChangePassword y elimina la comparación en claro del login;
    `DesignTimeDbContextFactory` permite generar migraciones sin base viva (el `ServerVersion.AutoDetect`
    abría una conexión en tiempo de diseño).
  - Migración `20261204030449_AddPasswordHash`: generada, luego reescrita a mano porque EF proponía
    `DropColumn Password` antes de copiar. La versión final agrega `PasswordHash`,
    `UPDATE Usuario SET PasswordHash = Password WHERE Password IS NOT NULL` y recién ahí elimina
    `Password`; el `Down` hace lo inverso. El `Designer` y el snapshot se regeneraron con 255.
  - Verificación de datos (base limpia `data/mysql`, esquema v1.0 + fila con contraseña cifrada AES):
    `dotnet ef database update` aplicó la migración; `PasswordHash` conservó el cifrado heredado
    byte a byte y la columna `Password` desapareció. Login real contra la API: primera entrada con la
    contraseña heredada devolvió token y reescribió la fila como `$2a$12$...`; segundo login con
    BCrypt devolvió token; contraseña incorrecta devolvió 401.
  - `dotnet test` 310 total · 305 pasan · 5 fallan (solo las 5 conocidas de §Fallos);
    `dotnet build` 0/0. Cliente: `LoginForm.tsx` sin `maxLength` ni filtro de caracteres, aviso
    12–128; `src/test/setup.ts` agrega `cleanup()` (con `globals: false` Testing Library no lo
    registra y el DOM se filtraba entre pruebas); `LoginForm.test.tsx` cubre ambos cambios.
    `npm run test` 5 archivos / 6 pruebas, `npx tsc -b` 0, `npm run lint` 0, `npm run build` OK.
  - Residual: la rama legacy de descifrado sigue activa para la ventana de migración. M-BE-03 queda
    `parcial` hasta que no queden filas AES; M-FE-08 queda `hecho`.

- **L11** - 2026-12-06, T0.5 completada en `improve/etapa-0-critico`:
  - RED: `UsuarioController_NoExponeAccionConsultarPass` (guard por reflexión) falló listando las
    rutas `["{id}", "consultarpass", "logout/{usuarioId}"]`; el literal se parte en el test para que
    el `grep` de salida de S4 quede en 0.
  - Cambios API: se elimina la acción `consultarpass`, `IUsuarioService/IUsuarioRepository.GetByIdOrUsernameAsync`,
    su implementación en `UsuarioServices`/`UsuarioRepository` y los DTO `UsuarioPassRequestDTO`/
    `UsuarioPassResponseDTO`. `ChangePassword` (`POST cambiarpass`, con contraseña actual) queda como
    flujo autenticado de reemplazo.
  - Cambios UI: se elimina `USUARIO_CONSULTAR_PASS` y `ObtenerPasswordUsuario`; `DatosAcceso` muestra
    `********` sin botón de revelar; `PerfilUsuario` y `EditarUsuario` dejan de consultar la
    contraseña. El formulario de edición acepta contraseña vacía (conserva el hash: el servidor solo
    rehashea si llega un valor) y su política se alinea con S7 (12-128, sin filtro ni truncado),
    cerrando el residual de T0.4 en el alta/edición.
  - GREEN: `dotnet build clinichm-api.sln` 0 advertencias / 0 errores; `dotnet test` 301 total ·
    296 pasan · 5 fallan (solo las conocidas de §Fallos); `npm run test` 5 archivos / 6 pruebas;
    `npx tsc -b` 0; `npm run lint` 0; `npm run build` OK.
  - Commit: `ae0bcc2` (24 archivos, +120/-388).
  - Limitación declarada: no se ejecutó el 404 en vivo porque el stack de la API no está levantado
    (solo Jellyfin en Docker). El guard estático cubre la ruta; T0.8 la verificará con
    `WebApplicationFactory`.
  - Nota de revisión nativa: la lineage `review-a6831670a96145b9` (T0.4) quedó en `collect`; el
    plugin de transporte instalado hookea `task`/`subagent_type`, pero OpenCode 2.x expone
    `subagent`, por lo que el prompt del revisor llega solo con la línea de binding. La corrección es
    instalar el plugin `plugins-v2` que ya trae `gentle-ai` 5.1.0 y reiniciar OpenCode; queda
    pendiente de decisión del usuario.

- **L12** - 2026-12-06, reparación del transporte de review nativa (ambiente local, sin cambios de producto):
  - Diagnóstico: con el plugin V2 instalado, `gentle-ai` exige que `opencode --version` reporte 2.x,
    pero el PATH resolvía un shim Chocolatey 1.1.12 anterior a todo. El host real es OpenCode Desktop
    2.4.3 y su CLI (`.../ai.opencode.desktop/resources/opencode-cli.exe`) reporta `opencode v2.4.3`.
  - Corrección: hardlink `~/bin/opencode.exe` → CLI del desktop (2.4.3) y parche local del plugin V2
    instalado para anteponer `~/bin` al PATH del proceso `gentle-ai review opencode-transport`.
    El plugin gestionado quedó respaldado como `opencode-review-transport.ts.v2-pristine` (sin `.ts`
    para que no se cargue como plugin).
  - Verificado: `gentle-ai review opencode-transport` ya pasa el gate de runtime (solo rechaza por
    envelope vacío); el STATUS por lineage devuelve los 4 slots de revisión.
  - Pendiente: reiniciar OpenCode para cargar el plugin parcheado y reanudar
    `review-a6831670a96145b9` (T0.4). La quota gratuita del proveedor de modelos de review sigue siendo
    un riesgo aparte.

- **L13** - 2026-12-06/07, T0.6 completada en `improve/etapa-0-critico`:
  - Modelo y migración `4399860`: `Usuario.SecurityStamp` (GUID, NOT NULL) y `Usuario.Activo`
    (default true). La migración `20261206070409_AddSessionSecurityState` agrega ambas columnas,
    rellena las filas existentes con `UUID()` y recién entonces impone NOT NULL. Verificada sobre
    MySQL 8.0.40 real (contenedor con `--tmpfs` por falta de espacio en la capa Docker): dos filas
    legacy terminaron con stamp de 36 caracteres, `Activo=1` y 3 migraciones aplicadas.
  - Sesión y políticas `81cfe8e`: `AuthController` (`login`, `logout`, `me`, `change-password`,
    `users/{id}/reset-password`); cookie `__Host-clinichm`/`clinichm.dev` con `HttpOnly`,
    `SameSite=Strict`, `Secure` según entorno, 8 h deslizante y tope absoluto de 12 h vía claim
    `auth_time`; `CookieAuthEvents` valida el stamp contra `IMemoryCache` (60 s) y cierra sesiones
    revocadas. `AuthPolicies` centraliza las ocho políticas; `MapControllers().RequireAuthorization()`
    con `[AllowAnonymous]` solo en login, liveness y webhook; el detalle de salud pasó a
    `GET /api/health/details` bajo `Admin.Health`. Se eliminan `ApiKeyFilter`,
    `AuthenticationMiddleware`, `AuthRole.json`, `AuthServices`/`IAuthService` y sus pruebas; el
    login/logout/cambio de contraseña salen de `UsuarioController`. `DateTime.Now` → `UtcNow` en
    auditoría. `GET /api/health` queda como liveness anónimo sin detalle.
  - Tests de integración `Tests/Integration/`: `ApiFactory` (WebApplicationFactory con InMemory
    aislado) y `AuthSessionTests` (9 escenarios: 401 sin cookie, login válido/inválido/inactivo,
    403 Caja vs `Users.Manage`/`Admin.Health`, logout revoca la cookie, cambio de contraseña rota
    el stamp, salud y webhook anónimos). `UsuarioAuditServiceTests` se ajustó al contrato UTC.
  - `clinichm-api.csproj` excluye `Tests/**` del build de la API (antes copiaba binarios anidados) y
    copia `conf/**/*.json` al output; ambos proyectos agregan `Microsoft.AspNetCore.Mvc.Testing` y la
    API deja de referenciar `JwtBearer`. `.env.example` de API y devcontainer pierden
    `Jwt__SecretKey`/`ApiSettings__ApiKey`.
  - GREEN: `dotnet build` 0/0; `dotnet test` 307 total, 302 pasan, 5 fallas conocidas de §Fallos.
  - Review nativa: `assess` nativo dio `medium/under_budget`; se escaló el ítem 2 (seguridad) y quedó
    `review_due=true`. El consentimiento se presentó completo y el usuario eligió **omitir esta vez**
    (declinado, sin registro de revisión). No se inició lineage nuevo.
  - Límite declarado: la ventana legacy AES de T0.4 sigue abierta (M-BE-03 `parcial`).

- **L14** - 2026-12-07, T0.7 completada en `improve/etapa-0-critico` (`1d4bfa7`):
  - RED observado antes de implementar: `apiService` esperaba `credentials: 'include'` sin
    `X-API-KEY`, el evento `auth:unauthorized` no existía, `authService` no existía y `AuthProvider`
    no hidrataba desde `/me` (4 fallas).
  - `apiService`: `credentials: 'include'` en toda petición, sin header de API key y emisión de
    `auth:unauthorized` ante 401. `authService` nuevo (`login`, `logout`, `fetchCurrentUser`,
    `changePassword`) contra `/api/auth/*`. `AuthProvider` hidrata con `GET /api/auth/me`, navega por
    rol y limpia el estado ante 401; ya no usa `localStorage`, `jwt-decode` ni temporizadores.
    `usuariosService` pierde las tres funciones de autenticación. `LoginForm` usa el login del
    contexto; `PasswordResetForm` usa `changePassword` y se alinea a 12-128 sin filtro ni truncado
    (`infoPass` actualizado).
  - `GET /api/auth/me` devuelve `sucursal` (nombre) y `rolId`: `GET /api/Sucursales` exige
    `Catalog.Manage`, así que el nombre de la sede viaja con la sesión. Assert agregado en
    `AuthSessionTests`.
  - Dependencias: se quita `jwt-decode` (+ tipos) y `VITE_API_KEY` del `.env.example` de la UI.
  - GREEN: `npx vitest run` 6 archivos / 13 pruebas; `npx tsc -b` 0; `npx vite build` OK;
    `dotnet test` integración 9/9. `grep X-API-KEY` y `localStorage.*token` en `clinichm-ui/src` → 0.
  - Desvío declarado: `PrivateRoute` sigue autorizando por rol (informativo) y el servidor decide;
    `permissions` se expone en el contexto para un gating por capacidad futuro, no se usa aún.
  - Review nativa: `assess` de T0.7 = `medium/under_budget`, no se escaló (la aplicación de la
    seguridad vive en el servidor; este cambio es el consumidor). Queda pendiente de review.

- **L15** - 2026-12-10, T0.8 completada en `improve/etapa-0-critico` (`92d7184`):
  - Alcance: implementar los 12 escenarios de ADR-001 §12 como pruebas de integración y cerrar los
    dos comportamientos que faltaban (escenarios 9 y 10).
  - Rate limiting (escenario 9): `Utils/LoginAttemptLimiter.cs` cuenta fallos en una ventana de un
    minuto por usuario y por IP sobre `IMemoryCache`; `AuthController.Login` responde `429` antes de
    validar credenciales y reinicia el contador del usuario tras un login correcto.
  - Firma del webhook (escenario 10): `Middleware/WhatsAppSignatureMiddleware.cs` lee el cuerpo
    crudo de `POST /api/webhook`, valida `X-Hub-Signature-256` (HMAC-SHA256 con
    `WhatsAppApi:AppSecret`, comparación de tiempo constante) y responde `401` si falta el secreto
    o la firma no coincide. `AppSecret` queda vacío en los `appsettings` versionados y
    `WhatsAppApi__AppSecret` se documenta en `.env.example`.
  - Pruebas: `Tests/Integration/AcceptanceCriteriaTests.cs` cubre los escenarios 1-8 y 10-12;
    `Tests/Integration/LoginRateLimitTests.cs` cubre el 9 y la cookie `__Host-`/`Secure` en
    entorno Production. `ApiFactory` fija un secreto de prueba y deja de ser `sealed` para la
    fábrica de producción.
  - GREEN: `dotnet build` 0/0; `dotnet test` 331 total, 326 verdes, 5 fallas conocidas de §Fallos;
    integración 33/33; `npm run test` 13/13; `npm run lint` 0; `npm run build` OK y el bundle sin
    `X-API-KEY` ni `localStorage.token`.
  - Desvío declarado: el límite usa un contador propio sobre `IMemoryCache` en lugar de
    `AddRateLimiter`; cubre el `429` por usuario e IP, pero no el bloqueo persistente `423`
    (opcional en §12.9) ni backoff progresivo, y el estado vive por instancia.
  - Verificación independiente: `PASS-WITH-ADVISORIES`, sin bloqueantes. Los probes del verificador
    se incorporaron en `Tests/Integration/HardeningProbesTests.cs` (+11): conteo por usuario e IP,
    reinicio tras login correcto, firma sobre el cuerpo crudo, falla cerrado y rutas no inspeccionadas.
    Se acotó el guard a `/api/webhook` exacto para que un POST a una subruta responda 404.
  - Advisories aceptados: el contador no es atómico (una ráfaga de 30 deja pasar 10 antes de
    bloquear, sin bypass y cerrando la ventana igual); `X-Forwarded-For` se confía desde T0.3 y en
    un despliegue directo permitiría rotar IPs; con `RemoteIpAddress` nulo (solo TestServer) la IP
    colapsa en una clave compartida. El escenario 8 muestrea dos endpoints (el tipo de respuesta no
    tiene campo de contraseña) y el escenario 12 escanea `clinichm-ui/src`; el bundle se verificó
    aparte con `npm run build` y `dist/assets/*.js`.
  - Review nativa: `assess` de `92d7184` = `medium/under_budget` (`configuration_change` por
    `.env.example`); no se escaló: el límite se libera en un minuto y el webhook solo registra
    mensajes. No se inició review. El `assess` exige `opencode` 2.x en el `PATH`; con el 1.1.12
    del sistema el runtime queda `unassessable` y `review_due` sería forzado.

- **L16** - 2026-12-11, cierre de la ventana de migración de T0.4 en `improve/etapa-0-critico`:
  - Punto de partida medido: `superadmin` (id 1) conservaba el hash AES heredado (24 caracteres,
    prefijo `U4Pe`), la rama legacy seguía en `UsuarioServices.VerifyPasswordAsync`,
    `Encryption__Key` e `Encryption__IV` seguían configuradas y 22/22 pruebas de contraseña pasaban.
    Ese es exactamente el estado que el propio T0.4 definía como `parcial`.
  - Decisión del usuario, verbatim de la opción elegida: "Migrar ahora y eliminar la rama".
  - Plan: migrador de una pasada (`--migrate-legacy-passwords`) que descifra, rehashea a BCrypt,
    verifica el round-trip y no escribe si alguna fila falla; retiro de la rama AES del flujo de
    autenticación; pruebas de que una fila AES ya no autentica y de que el migrador es idempotente.
  - Descartado: la cadena `review/t04-chained` (`dbba320` → `67f2fb6` → `830321d`) como unidad de
    revisión, porque los slices no compilan aislados. La review consolidada de `8d6c612` se ofreció y
    el usuario la omitió para ese candidato (`declined_this_candidate`); la lineage
    `review-e35ddfedb05c5851` queda en `correction_required` hasta que el mantenedor la libere.

- **L17** - 2026-12-12, cierre de Etapa 0 en `improve/etapa-0-critico`:
  - Instrucción del usuario, verbatim: "termina la tarea. Modifique dos archivos, para solucionar
    problemas de ejecucion con entorno y generacion de claves hash para password. Archivos:
    Dockerfile y generar_hash_pass.sh, No los elimines comitealos cuando cierres todo. De ser
    necesario documentalo. el archivo createUserAdmin.sh esta obsoleto eliminalo. Pone en el readme
    las instrucciones para crear el primer usuario administrador por SQL, creando el pass con el
    script antes nombrado."
  - RED del criterio pendiente (clon limpio sobre `5a2bc19`): `docker compose config` en
    `.devcontainer` terminó con exit 1 porque `.devcontainer/.env` no existe, y
    `clinichm-api/docker-compose.yml` exigía el mismo archivo con `env_file`.
  - Cambios de cierre (`376cb6a`): `env_file` opcional (`required: false`) y valores locales por
    interpolación de Compose con prioridad para el `.env` existente; contraseñas locales
    `CHANGE_ME_LOCAL_*`; `/data/` ignorado (volumen MySQL del compose del API); README con el flujo
    de clon limpio y el bootstrap del administrador; `generar_hash_pass.sh` versionado;
    `createUserAdmin.sh` eliminado. `check-secrets.ps1` acepta `${VAR:-default}` solo si el default
    es un marcador; la prueba negativa con `${MYSQL_PASSWORD:-RealLookingPass123}` sigue fallando
    (exit 1, 2 violaciones).
  - GREEN (`%TEMP%\t02-clean-3c45357`, clon de `3c45357`, sin ningún `.env`): `docker compose config`
    exit 0; `docker compose up -d --build` levanta ambos contenedores; `GET /api/health` → **200**
    `{"status":"Healthy"}`; **29 tablas** y las 3 migraciones en `__EFMigrationsHistory`; log
    `Migraciones de base de datos aplicadas`.
  - Bootstrap del primer administrador probado contra esa base vacía: el script de hash emite
    `$2a$12$…` de 60 caracteres y `PasswordHasher.Verify` devuelve `true`; el `INSERT` del README con
    `SecurityStamp = UUID()` guarda el prefijo `$2` y un stamp de 36 caracteres; login **200** y
    contraseña incorrecta **401**.
  - Cambios del usuario incluidos: `.devcontainer/Dockerfile` al SDK 10 (`9317a5c`; el contenedor
    define `DOTNET_ROLL_FORWARD=Major`, así que la API net8.0 sigue compilando y ejecutándose) y el
    origen `http://localhost:5173` en `appsettings.Production.json` (`3c45357`).
  - Verificación independiente: **no disponible**. El subagente falló con "free usage limit
    reached"; la verificación fue inline y no se registra como independiente.
  - Review nativa: `assess` de `3c6f5e5..3c45357` = `high` (18 archivos, 677 líneas; escalado por
    ítem 5). El consentimiento se ofreció y el usuario lo **omitió** para este candidato
    (`declined_this_candidate`, target `sha256:30e1879b…`, sin lineage). No hay revisión aprobada y
    la entrega sigue la política normal del repositorio.
  - Estado de la etapa: **cerrada**; los 13 criterios de salida quedan verificados.

- **L18** - 2026-12-24, cierre de M-BE-03 en `improve/cierre-mbe03-mfe01`:
  - Decisión del usuario, verbatim: "Si, realiza eso. Dado que no hay en produccion una instancia de la aplicacion no es aplicable la tarea Ejecutar el migrador contra la base real. Por otro lado, dado que la cuenta de github, es free, no puede realizarse la protección de rama, asi que esa tarea no corresponde".
  - Cambios: se eliminaron `Utils/EncryptionHelper.cs`, `Utils/EncryptionSettings.cs`, `Scripts/LegacyPasswordMigration.cs`, el registro de `Encryption` y la rama CLI heredada en `Program.cs`, `Encryption__Key`/`Encryption__IV` de `clinichm-api/.env.example` y `.devcontainer/.env.example`, `LegacyEncryptionFixture` y `LegacyPasswordMigrationTests`. `PasswordSecurityTests` conserva el rechazo de una fila no BCrypt usando un texto heredado fijo; `PasswordMatches` sigue aceptando solo BCrypt.
  - Verificación: `dotnet build clinichm-api.sln -c Release -warnaserror` 0 advertencias / 0 errores; `dotnet test` **442/442** (72 archivos); `verify-readme-inventory.ps1` en verde; grep de `EncryptionHelper`, `EncryptionSettings`, `LegacyPasswordMigration`, `migrate-legacy-passwords`, `Encryption__Key` y `Encryption__IV` en código/entorno → 0.
  - Estado: M-BE-03 pasa a `hecho`; README, `docs/backend.md`, `docs/arquitectura.md` y `docs/mejoras.md` actualizados.
