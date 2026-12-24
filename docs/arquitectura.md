# Arquitectura y tecnologías — ClinicHM

Documento de arquitectura del sistema **Clinic Health Manager**: visión de contexto, contenedores,
estilo arquitectónico de cada componente, contratos entre capas, modelo de dominio, integraciones,
despliegue y decisiones con sus consecuencias.

> **Base verificada:** rama `Refactor`, commit `6a8d690` (== `origin/develop`), 2026-12-02.
> Complementa —sin repetir— el detalle de [backend.md](./backend.md) y [frontend.md](./frontend.md).
> Los hallazgos accionables están en [mejoras.md](./mejoras.md).

---

## 1. Propósito y alcance

ClinicHM es una plataforma web para la gestión integral de una clínica: agenda de turnos, atención
de pacientes, caja y cobros, comisiones, inventario, personal, reportes e integración con WhatsApp.

Arquitectónicamente es un **monolito de dos contenedores**:

- `clinichm-ui`: SPA estática (React) servida por nginx.
- `clinichm-api`: API REST monolítica (.NET 8) con acceso directo a MySQL.

No hay microservicios, bus de mensajes ni cola de trabajos: toda la lógica vive en el proceso de la API
y toda la persistencia en una única base MySQL.

---

## 2. Contexto del sistema (C4 · nivel 1)

```mermaid
flowchart LR
  subgraph Personal["Personal de la clínica"]
    ADM["Administrador"]
    TUR["Turnos"]
    CAJ["Caja"]
    REC["Recepción"]
    STK["Stock"]
  end

  CHM["ClinicHM<br/>Gestión de clínica"]

  WA["WhatsApp Cloud API<br/>Meta / Graph API"]
  DOL["DolarAPI<br/>cotización blue"]

  ADM -->|"HTTPS"| CHM
  TUR -->|"HTTPS"| CHM
  CAJ -->|"HTTPS"| CHM
  REC -->|"HTTPS"| CHM
  STK -->|"HTTPS"| CHM

  CHM -->|"webhook entrante / envío saliente"| WA
  CHM -->|"consulta HTTP"| DOL
```

| Actor | Rol en el sistema | Módulos que usa |
|---|---|---|
| Administrador | Configuración y control total | Usuarios, médicos, sucursales, tratamientos, empleados, productos |
| Turnos | Agenda y gestión de citas | Turnos, agenda, pacientes |
| Caja | Cobros, retiros y cierres | Caja, cobro, retiro, cierre de caja |
| Recepción | Ingreso y seguimiento de pacientes | Recepción, pacientes, turnos |
| Stock | Inventario y productos | Stock, ingresos, productos |

No existen actores externos autenticados: el sistema no expone portal de pacientes ni API pública
documentada para terceros.

---

## 3. Contenedores (C4 · nivel 2)

```mermaid
flowchart TB
  subgraph Cliente["Navegador del usuario"]
    SPA["clinichm-ui<br/>React 19 + Vite + Tailwind<br/>SPA estática"]
  end

  subgraph Servidor["Servidor de aplicaciones"]
    NGX["nginx<br/>estáticos + fallback SPA"]
    API["clinichm-api<br/>ASP.NET Core 8<br/>REST / JSON"]
  end

  DB[("MySQL 8.0<br/>clinichmdb")]

  SPA -->|"1. carga bundle"| NGX
  SPA -->|"2. fetch JSON + cookie de sesión"| NGX
  NGX -->|"proxy /api"| API
  API -->|"EF Core / Pomelo"| DB
```

| Contenedor | Tecnología | Responsabilidad | Puerto típico |
|---|---|---|---|
| `clinichm-ui` | React 19, TypeScript 5.7, Vite 6, Tailwind 4, nginx | Interfaz de usuario, RBAC visual, validación de formularios | `5173` (dev) · `80` (prod) |
| `clinichm-api` | .NET 8, ASP.NET Core, EF Core 8, Serilog | Reglas de negocio, autorización, persistencia, integraciones | `5121` (dev) · `80` interno / `8080` publicado |
| `clinichmdb` | MySQL 8.0 (Pomelo) | Persistencia relacional | `3306` |

> En desarrollo, Vite hace proxy de `/api` hacia `http://localhost:5121`. En producción nginx
> también expone `location /api/` y hace proxy a `clinichm-api`, de modo que el navegador usa el
> mismo origen. Ver §11.3.

---

## 4. Stack tecnológico

### 4.1 Backend

| Área | Tecnología | Versión | Rol |
|---|---|---|---|
| Runtime | .NET / ASP.NET Core | 8.0 (LTS) | Host web, DI, middleware |
| ORM | EF Core + Pomelo MySQL | 8.0.3 / 8.0.2 | Code-First, DbContext único |
| Base de datos | MySQL | 8.0.x | Persistencia |
| Autenticación | Cookie Authentication | 8.0.3 | Sesión `HttpOnly` con revocación por stamp |
| Hashing | BCrypt.Net-Next | 4.0.3 | Hash de contraseñas (`workFactor` 12) |
| Cifrado | `System.Security.Cryptography` AES | - | Solo verificación de filas heredadas |
| Logging | Serilog (Console + File) | 4.2.0 | Logs estructurados |
| API docs | Swashbuckle | 6.6.2 | Swagger UI (solo Development) |
| Excel | ClosedXML | 0.104.2 | Importación/exportación |
| Salud | HealthChecks + MySQL | 8.0.3 / 8.0.1 | `/api/health` |
| Cliente HTTP | `IHttpClientFactory` (`HttpClient` inyectado) | — | WhatsApp y Dólar |
| Pruebas | xUnit + Moq + EF InMemory + Mvc.Testing | 2.5.3 / 4.20.70 / 8.0.3 | 437 pruebas (unitarias + integración) |

### 4.2 Frontend

| Área | Tecnología | Versión | Rol |
|---|---|---|---|
| UI | React / React DOM | 19.1.0 | Componentes |
| Bundler | Vite | 6.1.0 (instalado 6.3.5) | Dev server y build |
| Lenguaje | TypeScript | 5.7 | Tipado estático |
| Estilos | Tailwind CSS + `@tailwindcss/vite` | 4.0.11 | Utilidades |
| Componentes | `src/components/common/ui` (local) | — | Card, Typography, Tooltip, Checkbox |
| Routing | `react-router-dom` | 6.30.0 | Rutas y guardas por rol |
| Formularios | `react-hook-form` + `@hookform/resolvers` | 7.54.2 / 4.1.3 | Estado y validación |
| Esquemas | `zod` | 3.24.2 | Validación declarativa |
| Calendario | `react-big-calendar` | 1.18.0 | Agenda y turnos |
| Fechas | `dayjs` | 1.11.13 | Formateo y rangos (única librería) |
| Gráficos | `chart.js` + `react-chartjs-2` | 4.5 / 5.3 | Reportes y caja (única librería) |
| Iconos | `@heroicons/react` | 1.0.6 (+ 2.2.0 transitiva) | Iconografía |
| Sesión | cookie `HttpOnly` emitida por el API | - | JS no la lee; el navegador la reenvía |
| Calidad | ESLint 9 flat config + typescript-eslint | 9.19 / 8.22 | Lint |

### 4.3 Infraestructura

| Área | Tecnología | Uso |
|---|---|---|
| Contenedores | Docker multi-stage | Imágenes de API y UI |
| Orquestación local | docker-compose (uno por módulo) | API + MySQL · UI + nginx |
| Entorno de desarrollo | DevContainer (VS Code) | .NET SDK + MySQL 8 |
| Servidor estático | nginx (alpine) | SPA con `try_files` |

### 4.4 Riesgos de compatibilidad del stack

| Riesgo | Evidencia | Consecuencia |
|---|---|---|
| Triple librería de gráficos | `package.json` | Bundle inflado, tres APIs de mantenimiento (resuelto: quedó `chart.js` con `react-chartjs-2`) |
| Doble librería de fechas | `date-fns` + `dayjs` | Resuelto en T2.9: quedó `dayjs` |
| Node 18 en la imagen de build | `Dockerfile` `node:18-alpine` | Fin de soporte comunitario; Vite 6 requiere Node ≥18, conviene 20/22 |
| Paquetes de test en el proyecto API | `clinichm-api.csproj` | `xunit`/`Moq` en artefacto de producción |

---

## 5. Arquitectura del backend

### 5.1 Estilo

**Monolito modular por capas lógicas dentro de un único proyecto.** No hay separación física en
proyectos (`Domain`, `Application`, `Infrastructure`): las capas se expresan por carpetas y por
convención de nombres.

```
Controllers → Services (interfaz + Implements) → Repositories → AppDbContext → MySQL
                     ↑
        Filters / Middleware (transversal)
```

Consecuencia positiva: despliegue simple, navegación rápida, menos ceremonia.
Consecuencia negativa: el compilador no impide que un controlador salte capas o que un servicio use
`DbContext` directamente (de hecho, `ExcelServices` lo hace).

### 5.2 Capas y responsabilidades

| Capa | Ubicación | Responsabilidad | Depende de |
|---|---|---|---|
| Entrada HTTP | `Controllers/` (25) | Bind, validación básica, mapeo DTO, códigos de estado | Services |
| Transversal | `Middleware/`, `Utils/` | Excepciones, autenticación, API Key, normalización de errores | Framework |
| Negocio | `Services/` + `Services/Implements/` (28) | Reglas, mapeo entidad↔DTO, transacciones implícitas | Repositories |
| Datos | `Repositories/` (9) | Consultas EF Core | `AppDbContext` |
| Persistencia | `Data/AppDbContext.cs` | 28 `DbSet`, constraints, seed | MySQL |

### 5.3 Pipeline de una petición

```mermaid
sequenceDiagram
  participant B as Navegador
  participant M as ExceptionMiddleware
  participant C as CORS / HTTPS
  participant A as Cookie Authentication
  participant Z as Authorization
  participant CT as Controller
  participant S as Service
  participant R as Repository
  participant D as MySQL

  B->>M: HTTP request + cookie de sesión
  M->>C: try
  C->>A: origen / redirección
  A->>A: valida la cookie y el SecurityStamp (caché 60 s)
  A->>Z: principal autenticado
  Z->>Z: exige la política del endpoint
  Z->>CT: autorizado
  CT->>S: DTO
  S->>R: entidad / consulta
  R->>D: SQL
  D-->>R: filas
  R-->>S: entidades
  S-->>CT: DTO
  CT-->>B: JSON
  M-->>B: 401/500 normalizado si algo falla
```

Orden real registrado en `Program.cs`: `ExceptionMiddleware` → `WhatsAppSignatureMiddleware` (solo
`POST /api/webhook`) → `UseCors` → `UseHttpsRedirection` → `UseAuthentication` → `UseAuthorization`
→ filtros MVC (`NotFoundResultFilter`, `BadRequestResultFilter`).

### 5.4 Inyección de dependencias por convención

`Extensions/ServiceCollectionExtensions.cs`:

```csharp
assembly.GetTypes()
  .Where(t => t.IsClass && !t.IsAbstract &&
              (t.Name.EndsWith("Service") || t.Name.EndsWith("Services")))
  → por cada interfaz implementada: services.AddScoped(interfaz, tipo)
```

- Ventaja: agregar un servicio no requiere tocar la composición.
- Riesgo: el registro es implícito y **todas** las interfaces de la clase quedan registradas; un
  rename que rompa el sufijo deja el servicio sin registrar y el fallo aparece en runtime.
- Los repositorios sí se registran explícitamente (genérico + 8 específicos).

### 5.5 Patrones aplicados

| Patrón | Dónde | Observación |
|---|---|---|
| Repository (genérico + específico) | `Repositories/` | `Repository<T>` hace `SaveChanges` por operación (sin Unit of Work) |
| Service Layer | `Services/` | Interfaz por servicio; mapeo manual |
| DTO | `DTOs/` | Variantes `Request`/`Response`/`Full` |
| Filter / Middleware | `Utils/`, `Middleware/` | Transversal, registrado globalmente |
| Result filter | `NotFoundFilter`, `BadRequestFilter` | Normalizan cuerpo de error |
| Seed / constraints | `Data/` | Datos iniciales y unicidad |

### 5.6 Errores y logging

- `ExceptionMiddleware` captura todo y responde JSON: 401 para `UnauthorizedAccessException`,
  500 para el resto. **Incluye `ex.Message` e `InnerException` en la respuesta** (ver M-BE-12).
- El resto de la API lanza `new Exception("...", inner)` desde los servicios, perdiendo el tipo.
- Serilog: consola + `logs/log-.log` diario (5 archivos, 10 MB, rotación por tamaño).

### 5.7 Zona horaria

La zona de negocio es `America/Argentina/Buenos_Aires` y se resuelve de forma explícita en
`Utils/ArgentinaTime.cs` (`Now`/`Today` sobre un `TimeProvider`), sin tocar la caché global de
`TimeZoneInfo`. `Program.cs` registra `TimeProvider.System` en DI y los repositorios/servicios de
negocio reciben `TimeProvider` (opcional en pruebas, por defecto el del sistema). Los valores
persistidos (`FechaDePago`, `HoraIngreso`, etc.) conservan el reloj local argentino; la auditoría
de usuarios mantiene `DateTime.UtcNow` (T0.6).

---

## 6. Arquitectura del frontend

### 6.1 Estilo

**SPA por capas con estado local.** Sin store global ni librería de data-fetching.

```
main.tsx → App.tsx (Router) → AuthProvider (sesión)
                              → Layout (shell)
                              → Routes + PrivateRoute (RBAC)
                                  → pages/* (composición)
                                      → hooks/* (carga)
                                      → components/* (UI)
                                      → services/* (HTTP)
                                      → schema/* (validación)
```

### 6.2 Composición y routing

- `App.tsx` declara ~50 rutas agrupadas por rol mediante `<PrivateRoute allowedRoles={...}>`.
- El rol llega desde `GET /api/auth/me`; el servidor vuelve a decidir con `AuthPolicies`.
- Fallback `*` → `/login`.
- Las pantallas se cargan con `React.lazy` + `Suspense` en `App.tsx`; cada una es su propio chunk.

### 6.3 Estado y sesión

| Estado | Dónde vive | Persistencia |
|---|---|---|
| Sesión (`user`) | `AuthContext` (`utils/authProvider.tsx`) | cookie `HttpOnly` (no accesible desde JS) |
| Datos de pantalla | `useState` en hooks/páginas | efímero |
| Catálogos (médicos, roles, sucursales) | hooks `useCargarDropdown*` | efímero, recargado por pantalla |
| Formularios | `react-hook-form` | efímero |

No hay caché compartida entre pantallas: cada montaje vuelve a pedir catálogos.

### 6.4 Capa de datos

```
services/*.ts  →  request<T>  →  apiService(fetch)  →  ENDPOINTS (new URL)  →  API
```

- `apiService` agrega `credentials: 'include'`, `Accept` y `Content-Type` (solo con body). **No agrega `Authorization` ni API key.**
- `request<T>` centraliza serializado, query string, parseo y `AbortSignal`; los 28 servicios que consumen la API son declaraciones de endpoints.
- Un `401` emite `auth:unauthorized` y limpia la sesión; un `403` mantiene la sesión y notifica el motivo; sin timeout ni reintentos.
- Todo rechazo HTTP llega como `ApiError` con `status` (`DolarHoyService` consulta una API externa con `fetch` propio).

### 6.5 Formularios

`react-hook-form` + `zod` mediante hooks en `src/schema/` (`useFormularioNuevoTurno`, etc.).
Excepción: el login valida con estado local y no filtra ni trunca la contraseña; la regla de
fortaleza vive en el servidor.

### 6.6 UI

Tailwind 4 con utilidades globales (`index.css`) y primitivas locales en `components/common/ui`
(`Card`, `Typography`, `Tooltip`, `Checkbox`), sin dependencia externa de componentes.
Tablas reutilizables (`TableListados`, `EditableTableListados`), modales (`EliminarRegistro`,
`PopupNotas`) y calendarios con mappers entidad→evento.
Los componentes de caja, turnos y recepción separan su lógica en hooks
(`useCajaPanel`, `useTurnosPorEstado`, `useFormularioRecepcionDatos`, `useNuevoTurnoFormulario`,
`useContenedorDatosCaja`) y su presentación en subcomponentes; los cinco componentes más grandes
quedaron por debajo de 400 líneas (T2.10).

---

## 7. Contratos entre capas

| Aspecto | Regla actual |
|---|---|
| Protocolo | REST sobre HTTP, JSON |
| Rutas | `api/{Controlador}` con `[controller]`; acciones especiales por subruta (`rango-fecha`, `buscar-por-dni`); sesión bajo `api/auth/*` |
| Autenticación | Cookie `HttpOnly` validada por el servidor; autorización por política en todos los controladores |
| Nomenclatura | camelCase en JSON (frontend) ↔ PascalCase en C# |
| Decimales | `DecimalJsonConverter` redondea **todo** `decimal` a 2 posiciones al serializar |
| Errores | `{ message, error }` en 401/500; los filtros normalizan 400/404 |
| Formatos | Binarios Excel (`FileContentResult`) para plantillas y exportaciones |
| Fechas | ISO desde la API; formateo en cliente con `dayjs` |

Consecuencias: el contrato no está versionado ni tipado de forma compartida; los modelos TypeScript
se mantienen a mano y pueden divergir de los DTOs.

---

## 8. Modelo de dominio y datos

### 8.1 Dominios

| Dominio | Entidades principales |
|---|---|
| Agenda y atención | `Turnos`, `TurnosAfectados`, `EstadosTurnos`, `AgendaMedica`, `RecepcionPacientes` |
| Personas | `Pacientes`, `Medicos`, `Empleado`, `Usuario`, `Rol` |
| Catálogos | `Tratamientos`, `MedicoTratamiento`, `Sucursales`, `CategoriaProd`, `Producto`, `MedioDePago`, `TipoMovimiento`, `RoleComision` |
| Caja y cobros | `MovimientosCaja`, `CierreCaja`, `CobroProductos`, `CobroTratamientos`, `CobroNotas`, `Vouchers`, `PagoDeComisiones` |
| Inventario | `Stock`, `AuditStock` |
| Auditoría e integración | `UsuarioAudit`, `WhatsAppMessage` |

### 8.2 Relaciones núcleo (simplificado)

```mermaid
erDiagram
  PACIENTE ||--o{ TURNO : solicita
  MEDICO   ||--o{ TURNO : atiende
  MEDICO   ||--o{ AGENDA_MEDICA : publica
  SUCURSAL ||--o{ AGENDA_MEDICA : ubica
  TURNO    }o--|| ESTADO_TURNO : estado
  TURNO    ||--o{ TURNO_AFECTADO : historial
  PACIENTE ||--o{ RECEPCION : ingresa
  PACIENTE ||--o{ MOVIMIENTO_CAJA : paga
  MOVIMIENTO_CAJA }o--|| MEDIO_PAGO : medio
  MOVIMIENTO_CAJA ||--o{ COBRO_TRATAMIENTO : detalle
  MOVIMIENTO_CAJA ||--o{ COBRO_PRODUCTO : detalle
  CIERRE_CAJA ||--o{ MOVIMIENTO_CAJA : agrupa
  PRODUCTO ||--o{ STOCK : existencias
  PRODUCTO }o--|| CATEGORIA_PRODUCTO : clasifica
  USUARIO  }o--|| ROL : tiene
  USUARIO  }o--|| SUCURSAL : pertenece
  USUARIO  ||--o{ USUARIO_AUDITORIA : sesiones
```

Detalle completo de `DbSet` y convenciones en [backend.md §6](./backend.md#6-modelo-de-datos).

---

## 9. Integraciones externas

| Integración | Dirección | Autenticación | Configuración | Estado |
|---|---|---|---|---|
| WhatsApp Cloud API (Meta) | Entrante (webhook) + saliente (envío) | `VerifyToken` en GET; firma HMAC-SHA256 en POST; `Bearer AccessToken` saliente | `WhatsAppApi:*` | Webhook operativo; `ProcessMessageAsync` es un `TODO` que solo registra el mensaje |
| DolarAPI (dólar blue) | Saliente (GET) | Sin credenciales | `DolarApi:BaseUrl` | Operativo; usado por caja al registrar movimientos |

### 9.1 Flujo WhatsApp

```mermaid
sequenceDiagram
  participant U as Usuario WhatsApp
  participant META as Meta Graph API
  participant API as clinichm-api
  participant SVC as WhatsAppService

  META->>API: GET /api/webhook?hub.mode=subscribe&hub.verify_token=...
  API-->>META: 200 hub.challenge (o 401)

  U->>META: mensaje
  META->>API: POST /api/webhook (JSON)
  API->>SVC: ProcessMessageAsync(mensaje)
  SVC->>SVC: log (implementación pendiente)
  API-->>META: 200 { status: "Received" }

  API->>META: POST {BaseUrl}/sendMessage (Bearer token)
```

Observaciones: el `POST` valida `X-Hub-Signature-256` con `WhatsAppApi:AppSecret` sobre el cuerpo
crudo y responde `401` si falta el secreto o la firma no coincide (falla cerrado); el parseo asume
`Changes[0].Value.Messages[0]` sin comprobar nulos ni tipos de evento; `BaseUrl` incluye el
`{PhoneNumberId}` como placeholder de configuración.

### 9.2 Dólar

`DolarService` hace `GET` a `DolarApi:BaseUrl` y mapea `compra`/`fechaActualizacion` a `DolarDTO`.
Sin caché ni *timeout* explícito: cada movimiento de caja puede disparar una llamada externa.

---

## 10. Seguridad: modelo actual y límites de confianza

```mermaid
flowchart LR
  subgraph Internet
    BR["Navegador<br/>(cookie de sesión HttpOnly)"]
  end
  subgraph Servidor
    NG["nginx<br/>(estáticos + proxy /api)"]
    AP["API<br/>(cookie + políticas)"]
    DB[("MySQL")]
  end
  BR -->|"HTTPS"| NG
  NG -->|"proxy /api"| AP
  AP --> DB
```

| Control | Estado | Evidencia |
|---|---|---|
| Autenticación de usuario en el API | **Presente** | Cookie `HttpOnly` + `CookieAuthEvents` |
| Autorización por rol en el API | **Presente** | 8 políticas en `AuthPolicies`; `RequireAuthorization()` |
| Autorización por rol en el cliente | Presente (informativa) | `PrivateRoute` en `App.tsx` |
| Secreto compartido (API Key) | **Eliminado** | `ApiKeyFilter` ya no existe; bundle sin claves |
| Hashing de contraseñas | **Presente** (BCrypt; ventana AES heredada) | `PasswordHasher`, `UsuarioServices` |
| Exposición de contraseñas | **Eliminada** | Sin endpoint de lectura; hash irreversible |
| Validación de entrada | Parcial | DTOs sin `DataAnnotations`; Zod solo en cliente |
| CORS | Acotado por entorno | `AllowedOrigins` con orígenes explícitos y credenciales; sin comodín (`Program.cs` rechaza `*`) |
| TLS | Fuera de la aplicación | Depende del proxy externo |
| Rate limiting | **Presente** | `LoginAttemptLimiter`: 5 intentos/minuto por usuario e IP; `429` al exceder |
| Firma del webhook WhatsApp | **Presente** | `WhatsAppSignatureMiddleware` (HMAC-SHA256, falla cerrado) |
| Secretos fuera del repositorio | **Sí** | `appsettings` sin credenciales; `.env` ignorado y validado por `check-secrets.ps1` |

**Frontera de confianza real:** el límite es la cookie de sesión validada en el servidor contra el
`SecurityStamp`; el rol lo resuelve el API y se compara contra las políticas de capacidad de cada
controlador. El cliente no puede elevar su rol ni reutilizar una sesión revocada. Ver
[mejoras.md](./mejoras.md) M-BE-01…M-BE-05, M-SEC-04.

---

## 11. Despliegue e infraestructura

### 11.1 Desarrollo

```mermaid
flowchart LR
  DEV["DevContainer<br/>VS Code"] --> APID["dotnet run<br/>:5121"]
  DEVF["npm run dev<br/>Vite :5173"] -->|"proxy /api"| APID
  APID --> MY[("MySQL :3306")]
```

- `.devcontainer/docker-compose.yml`: servicio `app` (.NET SDK, workspace montado) + `mysql:8.0.40`.
- `postCreateCommand`: `.devcontainer/setup.sh`.
- Variables: `ASPNETCORE_ENVIRONMENT=Development`, `TZ=America/Argentina/Buenos_Aires`.

### 11.2 Producción (según repositorio)

```mermaid
flowchart LR
  U["Usuario"] -->|":80"| NGN["nginx<br/>SPA"]
  U -->|":8080"| APIP["clinichm-api"]
  APIP -->|":3306"| DBP[("MySQL<br/>volumen ./../data/mysql")]
```

- `clinichm-api/docker-compose.yml`: API `8080:80` + MySQL `database:3306` solo en la red de
  compose (sin puerto publicado en el host), credenciales por defecto o `.env`,
  `ASPNETCORE_ENVIRONMENT=Production`; MySQL 8 con valores por defecto de `sql_mode` y
  autenticación.
- `clinichm-ui/docker-compose.yml`: nginx `80:80`, `env_file: .env`.
- `nginx.conf`: solo `location /` con `try_files` (sin proxy a `/api`).

### 11.3 Puntos críticos del despliegue

| Punto | Detalle | Impacto |
|---|---|---|
| URL del API fijada en build | `.env` → `VITE_API_BASE_URL=http://localhost:8080/`; `.dockerignore` no excluye `.env`; Vite la incrusta en el bundle | El navegador del usuario final llamaría a **su propio** `localhost:8080` → API inalcanzable |
| `env_file` en runtime | `VITE_*` se resuelve en **build-time**, no al arrancar el contenedor | Cambiar variables en compose no tiene efecto sin reconstruir |
| Sin proxy `/api` en nginx | Obliga a CORS y a exponer el API en otra URL/puerto | Configuración más frágil; CORS debe estar bien acotado |
| Migraciones no versionadas | `Migrations/` en `.gitignore` y `.dockerignore` | Un clon limpio no puede crear el esquema |
| `appsettings.Production.json` no versionado | Compose no inyecta connection string | El contenedor falla al arrancar sin el archivo manual |
| Sin TLS propio | nginx y API en HTTP | Requiere terminación TLS externa no documentada |

---

## 12. Decisiones arquitectónicas

| ID | Decisión | Motivo aparente | Consecuencia positiva | Consecuencia negativa | Estado |
|---|---|---|---|---|---|
| AD-01 | Monolito por capas en un solo proyecto | Simplicidad de despliegue y navegación | Menos ceremonia, build rápido | La capa no se enforce; `ExcelServices` usa `DbContext` | Aceptada |
| AD-02 | DI por convención de nombre | Evitar registro manual | Agregar servicios sin tocar composición | Registro implícito, fallos en runtime | Aceptada con reservas |
| AD-03 | Repositorio genérico + específicos | Reducir duplicación | CRUD uniforme | `SaveChanges` por operación, sin UoW | Aceptada |
| AD-04 | DTOs mapeados a mano | Control explícito del contrato | Sin magia, fácil de leer | Duplicación y divergencia con TS | Aceptada |
| AD-05 | RBAC declarativo por `AuthRole.json` | Configurar permisos sin recompilar | Flexible en teoría | Archivo vacío ⇒ control inexistente | Reemplazada (T0.6) |
| AD-06 | Secreto compartido API Key cliente-servidor | Simplicidad inicial | Una sola barrera para todo | Secreto público; sin identidad | Reemplazada (T0.6) |
| AD-07 | JWT emitido y consumido solo por el cliente | Mostrar rol en la UI | UI con RBAC | Servidor sin identidad; `DateTime.Now` latente | Reemplazada (T0.6) |
| AD-08 | Cifrado reversible de contraseñas | Poder "consultar" la clave | Recuperación directa | Contraseñas recuperables y deterministas | Reemplazada (T0.4) |
| AD-09 | Configuración centralizada en `conf/` | Agrupar settings | Un único punto visible | `Sources.Clear()` + base path fijo; pierde estándares | Reemplazada (T2.7): configuración estándar en la raíz del proyecto; `conf/` solo conserva `toxinas.json` |
| AD-10 | SPA estática en nginx con proxy `/api` | Separar UI y API | Mismo origen; sin CORS en producción | Un contenedor más en la red interna | Aceptada |
| AD-11 | Tailwind 4 + primitivas propias | Velocidad de maquetado | Sin dependencia de componentes | Reimplementar Card/Tooltip/Checkbox (4 archivos) | Sustituida en T1.6: se retiró Material Tailwind |
| AD-12 | Estado local + fetch manual | Evitar dependencias | Stack pequeño | Sin caché ni manejo de error central | Aceptada |

> Las decisiones **AD-05, AD-06, AD-07 y AD-08** quedan reemplazadas por
> [ADR-001](./adr/ADR-001-autenticacion-y-autorizacion.md) (implementado en la Etapa 0).


---

## 13. Atributos de calidad

| Atributo | Evaluación | Evidencia |
|---|---|---|
| **Mantenibilidad** | Regular | Capas claras y convenciones consistentes; los cinco componentes de M-FE-11 quedaron por debajo de 400 líneas (T2.10), restan tres componentes de 400–520 líneas y el logging de UI está centralizado en `logger.ts` |
| **Testabilidad** | Mejorando | Backend 437 pruebas; frontend 220 con Vitest |
| **Seguridad** | Débil | Ver §10: autorización inexistente y contraseñas reversibles |
| **Rendimiento** | Regular | API paginada y acotada; frontend en 101 chunks con entrada ~124 kB gzip y gráficos diferidos |
| **Escalabilidad** | Limitada | Monolito con estado por proceso; sin caché distribuida ni paginación |
| **Observabilidad** | Buena (backend) / Nula (frontend) | Serilog + health checks; el cliente solo registra en consola |
| **Portabilidad** | Regular | Docker en ambos módulos; configuración y migraciones no reproducibles desde el repo |
| **Compatibilidad de dependencias** | Frágil | React 19/18 duplicado; Node 18 en build; librerías redundantes |
| **Consistencia de datos** | Regular | Sin Unit of Work; escrituras parciales posibles |

---

## 14. Límites conocidos y evolución

Los límites con mayor impacto arquitectónico, con su referencia al plan de mejora:

1. **Identidad y autorización no existen del lado servidor** → rediseñar el modelo de acceso
   (M-BE-01, M-BE-05). Es la decisión que condiciona todo lo demás.
2. **Credenciales reversibles y expuestas** → hashing BCrypt y eliminación de `consultarpass`
   (M-BE-02, M-BE-03). Queda la ventana AES: las filas heredadas se rehashean en su primer login
   correcto y la clave AES se retira al cerrarla.
3. **Configuración y despliegue no reproducibles** → versionar migraciones, inyectar secretos por
   entorno, definir proxy/TLS (M-BE-08, M-SEC-04, M-BE-19).
4. **Contrato API↔UI mantenido a mano** → evaluar generación de tipos desde OpenAPI si el contrato
   se estabiliza.
5. **Crecimiento del listado y del bundle** → paginación en API y code-splitting en UI
   (M-BE-10, M-FE-02).
6. **Separación física de capas** → si el monolito crece, el primer corte natural es extraer
   `Domain`/`Infrastructure` y, solo después, evaluar módulos desplegables.

Hoja de ruta priorizada: [mejoras.md § Hoja de ruta](./mejoras.md#hoja-de-ruta-sugerida).

---

## 15. Glosario

| Término | Significado en este sistema |
|---|---|
| **Cookie de sesión** | Cookie `HttpOnly` emitida por el API; reemplazó a la API Key y al JWT |
| **SecurityStamp** | Valor rotado al cambiar contraseña/rol o desactivar; invalida cookies emitidas |
| **RBAC** | Control de acceso por rol (`Admin`, `Turnos`, `Caja`, `Recepcion`, `Stock`) |
| **DTO** | Objeto de transferencia entre controller y cliente |
| **DbSet** | Colección EF Core mapeada a una tabla |
| **Turno** | Cita médica agendada |
| **Recepción** | Registro de ingreso/egreso del paciente a la clínica |
| **Cierre de caja** | Consolidación diaria de movimientos |
| **Comisión** | Pago calculado por rol/tratamiento |
| **Contenedor** | En este documento, unidad desplegable (UI, API, DB) |
