# ADR-001 — Autenticación y autorización del API

| Campo | Valor |
|---|---|
| **ID** | ADR-001 |
| **Estado** | Aceptado — implementado en la Etapa 0 (fases 0-4, 2026-12-10); cifrado AES y migrador retirados el 2026-12-24 (M-BE-03) |
| **Fecha** | 2026-12-02 |
| **Decisores** | Equipo ClinicHM (backend, frontend, operaciones) |
| **Relacionados** | M-BE-01, M-BE-02, M-BE-03, M-BE-05, M-BE-13, M-BE-14, M-SEC-04, M-FE-09 · AD-05, AD-06, AD-07, AD-08 |
| **Reemplaza** | El modelo descrito en [arquitectura.md §10](../arquitectura.md#10-seguridad-modelo-actual-y-límites-de-confianza) |

---

## 1. Resumen de la decisión

Se reemplaza el esquema actual —**API Key compartida en el cliente + JWT que nunca se valida**— por:

1. **Cookie de autenticación de ASP.NET Core** (`HttpOnly`, `Secure`, `SameSite=Strict`, host-only)
   emitida en `POST /api/auth/login`, con expiración deslizante de 8 h y tope absoluto de 12 h.
2. **Contraseñas hasheadas con BCrypt** (`workFactor` 12), con migración dual desde el AES actual.
3. **Autorización por políticas de capacidad** aplicadas globalmente, con `[AllowAnonymous]` explícito
   únicamente en login, salud y webhook.
4. **Despliegue same-origin**: nginx publica `/api` hacia el contenedor de la API, de modo que la
   cookie es de primera parte y desaparecen CORS y la URL de API horneada en el bundle.
5. **Retiro de la API Key del navegador** y del endpoint `consultarpass`.

La sesión es **sin estado en servidor** (cookie cifrada por Data Protection) con **revocación por
`SecurityStamp`**. No se introduce Identity, ni OIDC, ni una tabla de sesiones.

---

## 2. Contexto

ClinicHM es un monolito de dos contenedores: una SPA React servida por nginx y una API .NET 8 con
MySQL. Los clientes son exclusivamente navegadores de personal interno (5 roles) en una red de
clínica. No hay app móvil ni API pública para terceros.

El sistema ya cuenta con:

| Pieza existente | Estado |
|---|---|
| Tabla `Usuario` (`UserName`, `Password`, `RolId`, `SucursalID`) | En uso |
| Tabla `Rol` (`Nombre`) | En uso |
| Emisión de JWT HS256 con claims de rol y sucursal | En uso |
| `PrivateRoute` con RBAC en el cliente | En uso |
| `UsuarioAudit` (login/logout, IP, navegador) | En uso |
| BCrypt.Net-Next referenciado | **Sin uso** |
| `AuthRole.json` como matriz RBAC | **Vacío, inerte** |
| 295 pruebas xUnit | 290 en verde |

## 3. Problema

Verificado sobre el commit `6a8d690`:

| # | Hallazgo | Evidencia |
|---|---|---|
| 1 | **No hay autorización en el servidor**: 0 atributos `[Authorize]` en 25 controladores | `grep "[Authorize" Controllers/*.cs` |
| 2 | **El único control es una API Key pública**: se embebe en el bundle | `clinichm-ui/src/api/config.ts:3`, `.env.example` |
| 3 | **La matriz RBAC está vacía** | `conf/AuthRole.json` |
| 4 | **El JWT se emite pero no se exige ni se envía** | `AuthServices.cs`, `apiService.ts` |
| 5 | **Contraseñas con AES reversible y IV fijo** | `Utils/EncryptionHelper.cs`, `UsuarioServices.cs` |
| 6 | **Endpoint que devuelve la contraseña en claro** | `UsuarioController.cs:63-80` |
| 7 | **Secretos de producción en el repositorio** | `conf/appsettings.Development.json`, compose |

Consecuencia: cualquier poseedor de la API Key es administrador de facto; el rol solo existe en el
navegador. Es el riesgo que bloquea cualquier otra mejora.

## 4. Impulsores y restricciones

### Impulsores (ordenados)

1. **Confidencialidad de datos clínicos**: identidad verificable en cada request.
2. **Autorización efectiva por rol**, auditable y testeable.
3. **Eliminar credenciales recuperables** y secretos compartidos con el cliente.
4. **Simplicidad operativa**: despliegue on-prem, equipo pequeño, sin IdP corporativo.
5. **Compatibilidad con el stack**: ASP.NET Core 8, EF Core, MySQL, SPA existente.

### Restricciones

- Despliegue en contenedores sobre una red de clínica; sin garantía de proveedor de identidad.
- Decenas de usuarios, no miles: no se requiere escalado horizontal del estado de sesión.
- 295 pruebas existentes y una UI en producción: la migración no debe dejar una ventana sin servicio.
- MySQL 8 con Pomelo; las migraciones EF **no están versionadas** hoy (M-BE-08).

## 5. Supuestos

| ID | Supuesto | Si no se cumple |
|---|---|---|
| S-1 | Los clientes son solo navegadores de personal interno durante ≥ 2 años | Reevaluar Opción C (JWT + refresh) |
| S-2 | UI y API se publican bajo el mismo origen (`/` y `/api`) | Requiere `SameSite=None` + CORS con credenciales |
| S-3 | Se puede terminar TLS en nginx o en un proxy delante | `Secure` y el prefijo `__Host-` no son viables |
| S-4 | No hay integración SSO corporativa prevista | Reevaluar Opción E (OIDC) |

---

## 6. Opciones consideradas

### Opción A — Mantener el esquema actual

API Key compartida + JWT informativo en el cliente.

- ✅ Cero trabajo.
- ❌ No resuelve ninguno de los 7 problemas de §3. Descartada por definición de este ADR.

### Opción B — Cookie de autenticación + políticas + same-origin *(recomendada)*

Cookie cifrada emitida por ASP.NET Core, BCrypt, `RequireAuthorization` global y políticas por
capacidad.

- ✅ El navegador no puede leer el token (mitiga XSS de exfiltración).
- ✅ Sin refresh tokens ni estado de sesión en servidor.
- ✅ Revocación efectiva con `SecurityStamp`.
- ✅ Same-origin elimina CORS y el problema de la URL horneada.
- ✅ Encaja con el stack y con un equipo pequeño.
- ❌ Requiere cambiar el despliegue (proxy `/api`) y reescribir el bootstrap de sesión del SPA.
- ❌ Menos natural si en el futuro aparecen clientes no-navegador.

### Opción C — JWT de acceso corto + refresh token en cookie

- ✅ Mejor para clientes múltiples (móvil, integraciones).
- ✅ Escalado horizontal sin sesión.
- ❌ Más piezas: rotación de refresh, detección de reuso, tabla de tokens, revocación.
- ❌ Mantiene el token en memoria del SPA: superficie XSS mayor que una cookie `HttpOnly`.

### Opción D — ASP.NET Core Identity completo

- ✅ Hashing, lockout, tokens y validación de *security stamp* ya resueltos.
- ✅ Camino conocido y bien documentado.
- ❌ Introduce su propio esquema (`AspNetUsers`, `AspNetRoles`…) y obliga a migrar `Usuario`/`Rol`.
- ❌ Aporta mucho más de lo que el dominio necesita (2FA, confirmación de email, logins externos).

### Opción E — Proveedor OIDC externo (Entra ID, Auth0, Keycloak)

- ✅ Estándar, MFA y auditoría delegados.
- ❌ Dependencia operativa y de red en una clínica; costo y complejidad de alta disponibilidad.
- ❌ Desproporcionado para decenas de usuarios internos y un único despliegue.

## 7. Criterios y evaluación

Escala: **+++** cumple bien · **++** cumple · **+** cumple con reservas · **−** no cumple.

| Criterio (peso) | A | B | C | D | E |
|---|---|---|---|---|---|
| Seguridad de la sesión (25 %) | − | +++ | ++ | +++ | +++ |
| Simplicidad operativa (20 %) | +++ | +++ | ++ | + | − |
| Esfuerzo de migración (20 %) | +++ | ++ | + | + | − |
| Encaje con el stack actual (15 %) | +++ | +++ | ++ | ++ | + |
| Revocación de sesión (10 %) | − | ++ | ++ | +++ | +++ |
| Soporte multi-cliente futuro (10 %) | + | + | +++ | ++ | +++ |

**Resultado:** B y D empatan en seguridad; B gana en esfuerzo, encaje y operación. C queda como
segunda opción si S-1 deja de cumplirse.

## 8. Decisión

Se adopta la **Opción B**: autenticación por cookie de ASP.NET Core, contraseñas con BCrypt,
autorización por políticas y despliegue same-origin. La API Key se retira del navegador.
`AuthRole.json` se elimina como mecanismo de autorización.

Las decisiones de ciclo de vida (duración de sesión, política de contraseña, bloqueo por intentos)
se fijan en §9 y pueden ajustarse sin cambiar la arquitectura.

---

## 9. Diseño de la solución

### 9.1 Topología objetivo

```mermaid
flowchart LR
  B["Navegador<br/>SPA"] -->|"HTTPS · cookie HttpOnly"| N["nginx<br/>/ → estáticos<br/>/api → proxy"]
  N -->|"HTTP interno"| A["clinichm-api"]
  A --> D[("MySQL")]
  style B fill:#eef,stroke:#446
```

- `VITE_API_BASE_URL=/` (mismo origen). Vite mantiene el proxy en desarrollo.
- nginx: `location /api/ { proxy_pass http://clinichm-api:80/; }` + cabeceras `X-Forwarded-*`.
- API: `UseForwardedHeaders` con `X-Forwarded-Proto`/`X-Forwarded-For` y **no** forzar
  `UseHttpsRedirection` cuando el TLS lo termina el proxy.
- CORS deja de ser necesario; si se conserva para transición, con orígenes explícitos y
  `AllowCredentials`.

> Esta topología resuelve además el defecto de despliegue documentado en
> [arquitectura.md §11.3](../arquitectura.md#113-puntos-críticos-del-despliegue).

### 9.2 Autenticación

```mermaid
sequenceDiagram
  participant SPA
  participant API as /api/auth/login
  participant DB

  SPA->>API: POST { userName, password }
  API->>API: rate limit por IP + usuario
  API->>DB: buscar usuario + hash + estado
  alt credenciales válidas y cuenta activa
    API->>API: BCrypt.Verify / rehash si hace falta
    API->>DB: reset intentos, LastLoginAt, auditoría
    API-->>SPA: 200 + Set-Cookie (HttpOnly, Secure, SameSite=Strict)
  else inválidas
    API->>DB: incrementar intentos, auditoría
    API-->>SPA: 401 genérico (no revela existencia)
  end
```

**Configuración de la cookie**

| Propiedad | Valor |
|---|---|
| Nombre | `__Host-clinichm` (prod) · `clinichm.dev` (dev, sin prefijo) |
| `HttpOnly` | `true` |
| `Secure` | `Always` (prod) · `SameAsRequest` (dev) |
| `SameSite` | `Strict` |
| `Path` / `Domain` | `/` / sin dominio (host-only) |
| `ExpireTimeSpan` + `SlidingExpiration` | 8 h / `true` |
| Tope absoluto | 12 h, validado con claim `auth_time` en `OnValidatePrincipal` |
| Claims | `sub`, `name`, `role`, `rol_id`, `sucursal_id`, `auth_time`, `stamp` |

La sesión se crea con `HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal)`.
El `returnUrl` no se acepta de la query: la redirección post-login la decide el SPA.

### 9.3 Autorización

`MapControllers().RequireAuthorization()` fija la política por defecto. Solo quedan anónimos:

- `POST /api/auth/login`
- `GET /api/health` (liveness, **sin detalle de chequeos**)
- `GET|POST /api/webhook` (validación por firma, no por sesión)

Políticas por capacidad, definidas en un único archivo y mapeadas a los roles actuales:

| Política | Roles | Superficie |
|---|---|---|
| `Users.Manage` | Admin | `Usuario`, `Rol`, `UsuarioAudit` |
| `Catalog.Manage` | Admin | `Medicos`, `Sucursales`, `Tratamientos`, `MedicoTratamiento`, `Empleado`, `Producto`, `CategoriaProd`, `MedioDePago`, `RoleComision` |
| `Appointments.Manage` | Admin, Turnos, Recepcion | `Turnos`, `AgendaMedica`, `EstadosTurnos`, `Pacientes`, `TurnosAfectados` |
| `Reception.Manage` | Admin, Recepcion | `RecepcionPacientes` |
| `Cash.Operate` | Admin, Caja | `MovimientoCaja`, `CierreCaja`, `Cobro`, `PagoDeComisiones`, `Dolar` |
| `Stock.Manage` | Admin, Stock | `Stock`, `AuditStock`, `Producto` (lectura), `ImportData` |
| `Reports.Read` | todos | endpoints de reportes y exportaciones |
| `Admin.Health` | Admin | `/api/health` detallado |

- Los nombres de política son código; los roles siguen siendo datos (`Rol.Nombre`).
- Si un usuario cambia de rol, se rota su `SecurityStamp` y la sesión se invalida.
- El claim `role` es informativo para la UI; **la decisión se toma en el servidor**.

### 9.4 Contraseñas

- `BCrypt.Net.BCrypt.HashPassword(password, workFactor: 12)` al crear y al cambiar.
- `BCrypt.Verify` en login; si `PasswordNeedsRehash` → rehash transparente.
- Política en servidor: mínimo 12 caracteres, máximo 128, sin restricción de juego de caracteres.
- Prohibido devolver, loguear o serializar el hash. `UsuarioResponseDTO` no incluye credenciales.
- Se elimina `EncryptionHelper` y la sección `Encryption` cuando la migración termine. *(Cumplido el 2026-12-24: sin instancia productiva con filas AES, se retiraron `EncryptionHelper`, `EncryptionSettings`, el migrador y `Encryption__Key`/`Encryption__IV`.)*

### 9.5 Revocación

Columnas nuevas en `Usuario`: `SecurityStamp` (GUID) y `Activo` (bool).

- En cada request, `OnValidatePrincipal` compara el claim `stamp` con el valor vigente, con caché
  en memoria de 60 s para no consultar la base en cada llamada.
- Si difieren o `Activo = false` → `RejectPrincipal()` + `SignOutAsync` → 401.
- Se rota el stamp al cambiar contraseña, cambiar rol, desactivar la cuenta o forzar logout global.
- No se requiere tabla de sesiones ni lista de revocación.

### 9.6 Cambios de datos

| Cambio | Detalle | Migración |
|---|---|---|
| `Usuario.Password` → `PasswordHash` | `varchar(100)` con prefijo BCrypt (`$2…`) | Script idempotente: si no empieza con `$2`, descifrar con la clave AES vigente, hashear y escribir. Requiere backup previo y modo dry-run con conteo |
| `Usuario.SecurityStamp` | `char(36)`, default `UUID()` | Backfill por fila |
| `Usuario.Activo` | `bool`, default `true` | Backfill `true` |
| `Usuario.FailedLoginCount` | `int`, default `0` | Opcional para bloqueo (Fase 4) |
| `Usuario.LockoutEnd` | `datetime(6)`, nullable | Opcional para bloqueo (Fase 4) |
| `UsuarioAudit` | Reutilizar; añadir `Resultado` si se quiere distinguir éxito/fallo | Opcional |
| `AuthRole.json` | Eliminar junto con `AuthenticationMiddleware` | — |

**Estrategia de transición dual** (evita una ventana sin servicio): durante un release, el login
acepta ambos formatos —si el valor almacenado empieza con `$2` verifica con BCrypt; si no, descifra,
compara y rehashea en el momento—. Al finalizar la migración se elimina la rama legacy y la clave AES.

> Prerrequisito: versionar `Migrations/` o documentar el script SQL aplicado por entorno (M-BE-08).

### 9.7 Endpoints

| Acción | Endpoint | Estado |
|---|---|---|
| Login | `POST /api/auth/login` | **Nuevo** |
| Logout | `POST /api/auth/logout` | **Nuevo** (reemplaza `GET /api/Usuario/logout/{id}`) |
| Sesión actual | `GET /api/auth/me` | **Nuevo** (bootstrap del SPA) |
| Cambiar contraseña propia | `POST /api/auth/change-password` | **Nuevo** (reemplaza `POST /api/Usuario/cambiarpass`) |
| Reset administrado | `POST /api/auth/users/{id}/reset-password` | **Nuevo** (solo `Users.Manage`) |
| Consultar contraseña | `GET /api/Usuario/consultarpass` | **Eliminado** |
| Login legado | `POST /api/Usuario/login` | **Eliminado** |
| Health detallado | `GET /api/health` | Restringido a `Admin.Health`; liveness anónimo sin detalle |
| Webhook | `GET|POST /api/webhook` | Anónimo + firma HMAC |

`GET /api/auth/me` devuelve `{ id, userName, nombre, apellido, role, sucursalId, permissions[] }`.
Las `permissions` son las políticas efectivas, para que la UI no duplique la matriz de roles.

### 9.8 Frontend

| Cambio | Archivo |
|---|---|
| `credentials: 'include'` en todas las llamadas; sin `X-API-KEY` | `src/api/apiService.ts` |
| Bootstrap con `GET /api/auth/me`; sin `localStorage` ni `jwt-decode` | `src/utils/authProvider.tsx` |
| 401/403 centralizados → limpiar sesión y redirigir a `/login` | `apiService` + `AuthProvider` |
| Login por `POST /api/auth/login`; mensaje de error genérico | `src/services/usuariosService.ts`, `LoginForm.tsx` |
| Eliminar `ObtenerPasswordUsuario`; el formulario muestra "••••••" y una acción "Cambiar contraseña" | `EditarUsuario.tsx:32`, `PerfilUsuario.tsx:45` |
| Dejar de truncar/filtrar la contraseña (6–12 y `[a-zA-Z0-9!@#$%]`) | `LoginForm.tsx:96-101` |
| `VITE_API_BASE_URL=/` | `.env`, `.env.example`, `Dockerfile` |
| Eliminar `jwt-decode` del `package.json` | — |

`PrivateRoute` se mantiene como mejora de UX, pero **deja de ser un control de seguridad**.

### 9.9 Integraciones

- **Webhook WhatsApp**: validar `X-Hub-Signature-256` con `WhatsAppApi:AppSecret` sobre el cuerpo
  crudo (`EnableBuffering`), antes del binding. Rechazar con 401 si no coincide.
- **DolarAPI**: sin cambio de autenticación; la llamada la hace el servidor.

### 9.10 Controles complementarios

| Control | Implementación |
|---|---|
| CSRF | `SameSite=Strict` + validación de `Origin`/`Host` en métodos no seguros |
| Rate limiting | `AddRateLimiter`: 5 intentos/minuto por IP y por usuario en `/api/auth/login`; 429 al exceder |
| Fijación de sesión | La cookie se emite solo tras autenticar (estándar del handler) |
| Fuerza bruta | Fase 4: bloqueo temporal tras 5 fallos (`FailedLoginCount`/`LockoutEnd`) |
| Auditoría | `UsuarioAudit` para login OK/fallo, logout y cambio de contraseña, con IP y navegador |
| Secretos | `Jwt__SecretKey` (si se conserva para otros usos), `WhatsAppApi__AppSecret` y connection string por entorno (M-SEC-04) |

---

## 10. Consecuencias

### Positivas

- Identidad verificable en cada request y autorización efectiva por capacidad.
- La credencial de sesión no es accesible desde JavaScript.
- Desaparecen la API Key pública, `consultarpass` y el AES reversible.
- Se elimina CORS y el defecto de la URL `localhost` en el bundle.
- La sesión se revoca de forma determinista (cambio de contraseña, rol o baja).

### Negativas

- El despliegue de UI y API queda acoplado a un mismo origen: hay que configurar el proxy y TLS.
- La migración de contraseñas exige una ventana controlada, backup y verificación de conteos.
- Cambian ~8 archivos del frontend y los tests de autenticación existentes.
- Una cookie implica CSRF, que se mitiga con `SameSite` y validación de origen (no es "gratis").

### Neutras

- Se mantiene una sola base de datos y un solo proceso de API.
- No se agrega infraestructura nueva (sin Redis, sin IdP, sin tabla de sesiones).

---

## 11. Plan de migración

| Fase | Alcance | Criterio de salida | Rollback |
|---|---|---|---|
| **0. Preparación** | Versionar migraciones; backup; script de verificación de conteos; feature flag `Auth:Mode=ApiKey\|Cookie` | Migración aplicable en entorno limpio y en copia de producción | — |
| **1. Contraseñas** | BCrypt + login dual + eliminar `consultarpass` y su UI + tests | Ningún `Password` recuperable; login funciona en ambos formatos | Volver al binario anterior (los hashes nuevos no se pueden descifrar → requiere restaurar backup) |
| **2. Infra same-origin** | nginx `/api`, `VITE_API_BASE_URL=/`, TLS, `ForwardedHeaders` | SPA y API bajo el mismo origen; API Key aún activa | Revertir `nginx.conf` y el `.env` |
| **3. Sesión** | `/api/auth/*`, cookie, políticas, `RequireAuthorization`, frontend `credentials: include`, retiro de API Key | Suite de aceptación §12 en verde; API Key ausente del bundle | `Auth:Mode=ApiKey` (una release) |
| **4. Endurecimiento** | Rate limiting, bloqueo, firma de webhook, auditoría de fallos, health restringido | Pruebas de abuso y firma en verde | Independiente por control |

**Orden obligatorio:** la Fase 3 no puede desplegarse antes que la 2 (la cookie `Secure` + same-origin
es condición). La Fase 1 puede ir sola.

---

## 12. Criterios de aceptación

Pruebas de integración nuevas con `WebApplicationFactory<Program>` (el `Program` ya es `partial`):

| # | Escenario | Esperado |
|---|---|---|
| 1 | `GET /api/Pacientes` sin cookie | 401 |
| 2 | Login válido | 200 + `Set-Cookie` con `HttpOnly`, `Secure`, `SameSite=Strict` |
| 3 | Login inválido | 401 genérico; no distingue usuario inexistente de contraseña errónea |
| 4 | Cookie de rol Caja en endpoint de `Users.Manage` | 403 |
| 5 | Logout y reutilización de la cookie | 401 |
| 6 | Cambio de contraseña | Invalida sesiones previas (stamp rotado) |
| 7 | Columna de contraseña | Empieza con `$2`; no contiene el texto plano |
| 8 | Cualquier respuesta del API | No incluye `password` ni hash |
| 9 | 6 intentos fallidos en un minuto | 429 (y 423 si se habilita bloqueo) |
| 10 | Webhook sin firma / con firma inválida | 401 |
| 11 | `GET /api/health` anónimo | 200 sin detalle de chequeos |
| 12 | Bundle de producción | Sin `X-API-KEY`, sin API Key, sin `localStorage.token` |

Verificaciones estáticas:

- `grep -r "X-API-KEY" clinichm-ui/src` → 0
- `grep -r "consultarpass" clinichm-api clinichm-ui/src` → 0
- `grep -r "EncryptionHelper\|Encryption:Key" clinichm-api` → 0 al cierre de Fase 1
- `grep -r "\[Authorize" clinichm-api/Controllers` → cobertura por política en todos

Las 295 pruebas actuales: la mayoría instancia controladores con mocks y no usa el pipeline, por lo
que no se ven afectadas; requieren ajuste `UsuarioControllerTests`, `AuthServicesTests`,
`UsuarioServicesTests` y `UsuarioAuditServiceTests`.

---

## 13. Riesgos y mitigaciones

| Riesgo | Prob. | Impacto | Mitigación |
|---|---|---|---|
| La migración de hashes falla a mitad | Media | Alto | Backup + script idempotente + dry-run + modo dual + verificación de conteos |
| `Secure`/`__Host-` mal configurado y nadie puede iniciar sesión | Media | Alto | Probar en staging con TLS; fallback documentado a `clinichm.auth` sin prefijo |
| `UseHttpsRedirection` detrás del proxy provoca bucles | Media | Medio | `ForwardedHeaders` + desactivar la redirección cuando el proxy termina TLS |
| La cookie no viaja por diferencias de origen | Media | Alto | Fase 2 obligatoria; probar `SameSite`/`Secure` en el navegador real |
| CSRF por no validar origen | Baja | Medio | `SameSite=Strict` + validación de `Origin`/`Host` |
| Rol cacheado en sesión tras un cambio | Media | Medio | Rotar `SecurityStamp` al cambiar rol |
| Se pierde la trazabilidad de auditoría | Baja | Medio | Instrumentar login OK/fallo y logout en `UsuarioAudit` antes de retirar el login legado |
| Deuda de tests de autenticación | Alta | Medio | Suite de aceptación §12 como bloqueante de la Fase 3 |

---

## 14. Disparadores de revisión

Reabrir este ADR si ocurre cualquiera de estos:

1. Se planifica una app móvil o integraciones de terceros → pasar a Opción C.
2. Se adopta un proveedor de identidad corporativo → Opción E.
3. Se necesita sesión compartida entre instancias de API → estado distribuido o JWT.
4. El volumen de usuarios internos supera lo que justifica administración local (~cientos).
5. Se requiere MFA → evaluar Identity u OIDC antes que extender este esquema.

---

## 15. Referencias

- [arquitectura.md](../arquitectura.md) — contexto, contenedores y decisiones AD-01…AD-12.
- [backend.md](../backend.md) — inventario de endpoints y configuración actual.
- [frontend.md](../frontend.md) — flujo de autenticación actual y capa de datos.
- [mejoras.md](../mejoras.md) — M-BE-01, M-BE-02, M-BE-03, M-BE-05, M-BE-13, M-FE-09.
- ASP.NET Core 8 — *Cookie authentication* y *Policy-based authorization*.
- OWASP ASVS 4.0 — V2 (autenticación) y V3 (sesión).
