# Backend — ClinicHM API

Documentación técnica del servicio `clinichm-api` (.NET 8 / ASP.NET Core + EF Core + MySQL).

> Verificado el 2026-12-07 sobre la rama `improve/etapa-0-critico`, al cierre de T0.7.
> Resultados de build y tests en la sección [Verificación](#11-verificación-ejecutada).

---

## 1. Resumen

API REST monolítica que expone los módulos operativos de una clínica: turnos y agenda médica,
pacientes y recepción, caja y cobros, comisiones, stock y productos, empleados, sucursales,
usuarios/roles, auditoría, reportes Excel, integración WhatsApp y cotización del dólar.

- **140 endpoints** distribuidos en **26 controladores**.
- **28 entidades** EF Core (Code-First) en **un único `DbContext`**.
- **27 servicios** de aplicación y **9 repositorios** (1 genérico + 8 específicos).
- **446 pruebas** xUnit (446 pasan).
- Organización en capas lógicas dentro de **un solo proyecto** (no hay proyectos separados de dominio/infraestructura).

---

## 2. Stack tecnológico

| Componente | Versión | Uso |
|---|---|---|
| ASP.NET Core | net8.0 (LTS) | Framework web, DI, middleware |
| Entity Framework Core | 8.0.3 | ORM |
| Pomelo.EntityFrameworkCore.MySql | 8.0.2 | Provider MySQL |
| MySQL | 8.0.x | Base de datos |
| Cookie Authentication | 8.0.3 | Sesión con cookie `HttpOnly` |
| BCrypt.Net-Next | 4.0.3 | Hashing de contraseñas (`workFactor` 12) |
| Serilog | 4.2.0 | Logging a consola + archivo rotativo |
| Swashbuckle | 6.6.2 | Swagger UI |
| ClosedXML | 0.104.2 | Importación/exportación Excel |
| HealthChecks + AspNetCore.HealthChecks.MySql | 8.0.3 / 8.0.1 | `/api/health` |
| xUnit + Moq + EF InMemory + Mvc.Testing | 2.5.3 / 4.20.70 / 8.0.3 | Pruebas (proyecto `Tests/`, excluido del build de la API) |

---

## 3. Cómo ejecutar

### Requisitos
- .NET SDK 8.0
- MySQL 8.0 accesible (local, contenedor o DevContainer)

### Desarrollo

```bash
cd clinichm-api
dotnet restore
dotnet run
```

- API: `http://localhost:5121` (perfil `http` de `Properties/launchSettings.json`)
- Swagger: `http://localhost:5121/swagger` (solo si `ASPNETCORE_ENVIRONMENT=Development`)
- Health: `GET http://localhost:5121/api/health`

### Pruebas

```bash
cd clinichm-api
dotnet test
```

El proyecto de pruebas vive en `clinichm-api.Tests/`, hermano del proyecto API.

### Docker

```bash
cd clinichm-api
docker-compose up -d
```

API en `http://localhost:8080`. MySQL no publica puerto en el host: queda accesible solo en la red
de compose como `database:3306` (desde el host, `docker compose exec database mysql ...` o un
override local no versionado). Se conservan los valores por defecto de MySQL 8: `sql_mode` completo
y `caching_sha2_password`.

---

## 4. Arquitectura

### Capas (dentro de un único proyecto)

```
┌──────────────────────────────────────────────────────────┐
│ Controllers (26)          HTTP, Binding, DTO in/out      │
├──────────────────────────────────────────────────────────┤
│ Middleware / Filters      Exception, NotFound,           │
│                           BadRequest                     │
├──────────────────────────────────────────────────────────┤
│ Services (27)             Lógica de negocio              │
│   Services/Implements/    Implementaciones concretas     │
├──────────────────────────────────────────────────────────┤
│ Repositories (9)          Acceso a datos                 │
├──────────────────────────────────────────────────────────┤
│ AppDbContext (28 DbSet)   EF Core Code-First             │
├──────────────────────────────────────────────────────────┤
│ MySQL 8.0                                                │
└──────────────────────────────────────────────────────────┘
```

### Flujo de una petición (orden real en `Program.cs`)

```
ExceptionMiddleware          ← captura 401 y 500, responde JSON
  → UseCors
  → UseHttpsRedirection
  → UseAuthentication        ← valida la cookie de sesión
  → UseAuthorization         ← exige la política de capacidad del endpoint
  → Controller → Service → Repository → MySQL
  → NotFoundResultFilter / BadRequestResultFilter (normalizan la respuesta)
```

### Inyección de dependencias

`Extensions/ServiceCollectionExtensions.cs` registra automáticamente, por convención de nombre,
toda clase no abstracta cuyo nombre termine en `Service`/`Services`, asociándola a **todas** sus
interfaces. Los repositorios se registran de forma explícita (genérico + específicos).

---

## 5. Estructura de carpetas

```
clinichm-api/
├── Controllers/          25 controladores REST
├── Services/             27 interfaces (I*Service.cs)
│   └── Implements/       27 implementaciones
├── Repositories/         IRepository<T> + Repository<T> + 8 repositorios específicos
├── Models/               30 modelos de persistencia (28 expuestos como DbSet)
├── DTOs/                 27 contratos de entrada/salida
├── Data/                 AppDbContext, SeedData, UniqueConstraintsConfig, CapitalizeStringConverter
├── Middleware/           ExceptionMiddleware
├── Utils/                AuthPolicies, CookieAuthEvents, PasswordHasher/Policy, filtros, EncryptionSettings, EncryptionHelper (legacy)
├── Extensions/           ServiceCollectionExtensions (registro DI)
├── Migrations/           Versionado en Git; se aplica al arrancar
├── Tests/                Proyecto xUnit anidado dentro del proyecto API (excluido de su build)
├── conf/                 toxinas.json (configuración de dominio)
├── appsettings.json      Configuración base (logging)
├── appsettings.*.json    Overrides por entorno, sin secretos
├── Scripts/              datamodelDB.sql + scripts bash de datos/healthcheck
├── Mocks/                Excel/JSON de prueba
├── logs/                 Salida de Serilog (ignorado en Git)
├── Program.cs            Composición raíz (config, DI, pipeline)
├── Dockerfile            Multi-stage
└── docker-compose.yml    API + MySQL
```

---

## 6. Modelo de datos

28 `DbSet` declarados en `Data/AppDbContext.cs`:

| Dominio | Entidades |
|---|---|
| Agenda / atención | `Turnos`, `TurnosAfectados`, `EstadosTurnos`, `AgendaMedica`, `RecepcionPacientes` |
| Personas | `Pacientes`, `Medicos`, `Empleado`, `Usuario`, `Rol` |
| Catálogos | `Tratamientos`, `MedicoTratamiento`, `Sucursales`, `CategoriaProd`, `Producto`, `MedioDePago`, `TipoMovimiento`, `RoleComision` |
| Caja / cobros | `MovimientosCaja`, `CierreCaja`, `CobroProductos`, `CobroTratamientos`, `CobroNotas`, `Vouchers`, `PagoDeComisiones` |
| Stock | `Stock`, `AuditStock` |
| Auditoría / integración | `UsuarioAudit`, `WhatsAppMessage` |

Convenciones observadas:
- Relaciones y restricciones únicas configuradas en `Data/UniqueConstraintsConfig.cs`.
- Conversión de strings a Capitalize en `Data/CapitalizeStringConverter.cs`.
- Serialización decimal global vía `DecimalJsonConverter`: redondea todo `decimal` a 2 decimales al escribir JSON.
- Seeding en `Data/SeedData.cs`.

---

## 7. Inventario de endpoints

Todos los controladores usan `[Route("api/[controller]")]` y `[ApiController]`.

| Controlador | Ruta | Endpoints | Propósito |
|---|---|---|---|
| `AgendaMedicaController` | `api/AgendaMedica` | 7 | Horarios y disponibilidad médica |
| `AuditStockController` | `api/AuditStock` | 1 | Auditoría de movimientos de stock |
| `CategoriaProdController` | `api/CategoriaProd` | 5 | CRUD categorías de producto |
| `CierreCajaController` | `api/CierreCaja` | 11 | Cierres, totales y reportes Excel |
| `EmpleadoController` | `api/Empleado` | 5 | CRUD empleados |
| `EstadosTurnosController` | `api/EstadosTurnos` | 5 | CRUD estados de turno |
| `HealthCheckController` | `api/health` | 1 | Salud de app y MySQL |
| `ImportDataController` | `api/ImportData` | 2 | Plantillas e importación masiva Excel |
| `MedicosController` | `api/Medicos` | 5 | CRUD médicos |
| `MedicoTratamientoController` | `api/MedicoTratamiento` | 5 | Asignación médico↔tratamiento |
| `MedioDePagoController` | `api/MedioDePago` | 5 | CRUD medios de pago |
| `MovimientoCajaController` | `api/MovimientoCaja` | 9 | Movimientos, resumen, cierre, retiros y export |
| `PacientesController` | `api/Pacientes` | 10 | ABM, búsqueda DNI, listado paginado, estadísticas |
| `PagoDeComisionesController` | `api/PagoDeComisiones` | 6 | Liquidación de comisiones |
| `ProductoController` | `api/Producto` | 5 | CRUD productos |
| `RecepcionPacientesController` | `api/RecepcionPacientes` | 7 | Ingreso/egreso y estados |
| `RolController` | `api/Rol` | 5 | CRUD roles |
| `RoleComisionController` | `api/RoleComision` | 5 | Comisión por rol |
| `StockController` | `api/Stock` | 6 | Inventario, transferencias, export |
| `SucursalesController` | `api/Sucursales` | 5 | CRUD sucursales |
| `TratamientosController` | `api/Tratamientos` | 5 | CRUD tratamientos |
| `TurnosController` | `api/Turnos` | 10 | Agenda, rango de fechas, afectados |
| `UsuarioAuditController` | `api/UsuarioAudit` | 2 | Historial de sesiones |
| `UsuarioController` | `api/Usuario` | 5 | ABM de usuarios |
| `AuthController` | `api/auth` | 5 | Login, logout, sesión, cambio y reset de contraseña |
| `WhatsAppWebhookController` | `api/webhook` | 2 | Webhook Meta/WhatsApp Cloud API |

**Total: 140 endpoints.**

### Listados paginados

`GET api/Pacientes`, `GET api/Turnos`, `GET api/MovimientoCaja` y `GET api/AuditStock` devuelven
una página con la forma `{ items, total, page, pageSize }` (`PagedResult<T>`). El servidor normaliza
los parámetros (`Pagination.Normalize`): página mínima 1, `pageSize` por defecto 25 y techo 100; un
valor ausente o fuera de rango cae al valor válido en vez de romper el listado. No existe la
variante que devuelva la tabla completa.

Cada listado exige un orden explícito en el repositorio (`GetPagedAsync`), porque sin `ORDER BY`
el motor puede devolver filas distintas en cada página. Los filtros de la pantalla viajan como
parámetros de consulta: `search` en Pacientes; `pacienteId` en Turnos; `tipoMovimiento`, `medioPago`,
`sucursal`, `mes` (1-12) e `idCierreCaja` en MovimientoCaja; AuditStock no recibe filtros.

Los consumidores que necesitan el conjunto completo usan un endpoint de agregación en lugar de
descargar todas las filas:

- `GET api/Pacientes/estadisticas`: totales del reporte de captación por rango de edad y por medio
  de publicidad.
- `GET api/MovimientoCaja/resumen`: totales por medio de pago, ingresos totales y serie de montos
  para el filtro vigente.
- `GET api/MovimientoCaja/cierre/{idCierreCaja}`: movimientos de un cierre. Está acotado por clave,
  así que devuelve el conjunto completo y no es un listado creciente.

### Salud y Swagger

`GET api/health` (anónimo) devuelve `{ status }`. `GET api/health/details` (política
`Admin.Health`) devuelve `{ status, checks, totalDuration }` como objeto JSON. En Development,
Swagger publica el esquema `cookieAuth` (`apiKey` en cookie, nombre vigente de la cookie de
sesión) y el requisito global; el login `POST api/auth/login` se prueba desde la misma página y
el navegador envía la cookie HttpOnly en los endpoints protegidos.

---

## 8. Seguridad y autenticación (comportamiento real)

La sesión se apoya en una **cookie `HttpOnly`** emitida por `AuthController` y validada por el
middleware de autenticación de ASP.NET Core:

1. **Login** — `POST /api/auth/login` valida las credenciales y crea el `ClaimsPrincipal` con
   `Name`, `Role`, `rol_id`, `nombre`, `apellido`, `sucursal_id`, `stamp` (SecurityStamp) y
   `auth_time`. La cookie es `__Host-clinichm` en producción y `clinichm.dev` en desarrollo,
   `HttpOnly`, `SameSite=Strict`, `Secure` según entorno, 8 h deslizante y 12 h absolutas.
2. **Autorización por capacidad** — `Utils/AuthPolicies.cs` define ocho políticas
   (`Users.Manage`, `Catalog.Manage`, `Appointments.Manage`, `Reception.Manage`, `Cash.Operate`,
   `Stock.Manage`, `Reports.Read`, `Admin.Health`) y los roles que las satisfacen. Cada controlador
   declara `[Authorize(Policy = ...)]` y `MapControllers().RequireAuthorization()` cierra el
   resto. Solo login, liveness y webhook son anónimos.
3. **Revocación** - al cambiar contraseña, cambiar rol, desactivar o hacer logout se rota
   `Usuario.SecurityStamp`. `CookieAuthEvents.ValidatePrincipal` compara el claim `stamp` contra la
   base con una caché de 60 s, de modo que una cookie copiada deja de servir.
4. **Límite de intentos** - `Utils/LoginAttemptLimiter.cs` cuenta los fallos de login en una
   ventana de un minuto por usuario y por IP; al sexto intento `POST /api/auth/login` responde
   `429` antes de validar credenciales. Un login correcto reinicia el contador del usuario.
5. **Webhook** - `POST /api/webhook` no usa sesión pero exige `X-Hub-Signature-256` (HMAC-SHA256
   sobre el cuerpo crudo con `WhatsAppApi:AppSecret`, comparación de tiempo constante). Sin secreto
   configurado o con firma inválida responde `401`; `GET` valida `hub.verify_token`.
6. **CORS** - `Program.cs` lee `AllowedOrigins` y rechaza el comodín `*` al arrancar. Solo los
   orígenes listados reciben cabeceras CORS, con `AllowCredentials` para la cookie de sesión.
   Development declara `http://localhost:5173`; Production mantiene su lista explícita. La UI
   servida por nginx y el proxy de Vite comparten origen y no dependen de CORS.

### Consecuencia operativa

El servidor decide el acceso: el rol y los permisos que muestra el cliente son informativos. La
UI solo recibe la cookie y consulta `GET /api/auth/me`; no hay API keys ni tokens en el bundle.
El antiguo `ApiKeyFilter`, el JWT y `AuthenticationMiddleware` fueron eliminados en T0.6
(M-BE-01, M-BE-05, M-BE-16).

### Contraseñas

- Almacenamiento: BCrypt con `workFactor` 12 y prefijo `$2` (`Utils/PasswordHasher.cs`).
- Login: `UsuarioServices` verifica el hash BCrypt; las filas heredadas con cifrado AES se
  verifican con `Encryption__Key` y se reescriben como BCrypt en el primer login correcto (ventana
  de migración). Ver detalle en `docs/mejoras.md` (M-BE-03).
- Política: entre 12 y 128 caracteres, sin restringir el juego de caracteres (`Utils/PasswordPolicy.cs`);
  se aplica en alta, edición y cambio de contraseña.
- No existe endpoint que devuelva la contraseña ni el hash. El cambio de contraseña es
  `POST /api/auth/change-password` (requiere la contraseña actual y reemite la sesión); el reset
  administrativo es `POST /api/auth/users/{id}/reset-password`. El antiguo endpoint de consulta
  se eliminó en T0.5 (M-BE-02).

---

## 9. Configuración

La API usa la cadena de configuración estándar de ASP.NET Core (`WebApplication.CreateBuilder`):
`appsettings.json` y `appsettings.{Environment}.json` del content root (raíz del proyecto),
secretos de usuario en Development (`UserSecretsId` `clinichm-api-dev`, también disponible con
`dotnet user-secrets`) y variables de entorno (más argumentos de línea de comandos). No se llama a
`Sources.Clear()` ni se busca `conf/` relativo a `Directory.GetCurrentDirectory()`, así que el
arranque no depende del directorio de trabajo.

| Archivo | Estado en Git | Contenido |
|---|---|---|
| `clinichm-api/appsettings.json` | versionado | Solo `Logging` |
| `clinichm-api/appsettings.Development.json` | versionado | `WhatsAppApi`, `DolarApi`, `AllowedOrigins` (orígenes explícitos, sin comodín) |
| `clinichm-api/appsettings.Production.json` | versionado | Overrides de producción sin secretos (`AllowedOrigins` explícitos) |
| `clinichm-api/conf/toxinas.json` | versionado | Configuración de dominio: valores unitarios de toxinas |

Las credenciales (`ConnectionStrings__DefaultConnection`, `WhatsAppApi__AppSecret`,
`Encryption__Key`/`IV` mientras existan filas AES) se resuelven por variables de entorno o, en
desarrollo, por secretos de usuario (`dotnet user-secrets set ... --project clinichm-api`).

Variables de entorno relevantes: `ASPNETCORE_ENVIRONMENT`, `TZ`, `ConnectionStrings__DefaultConnection`.

> `appsettings.Production.json` está versionado sin secretos; la cadena de conexión llega como
> `ConnectionStrings__DefaultConnection` desde el entorno o `docker-compose`.

---

## 10. Convenciones de código

- **Controllers**: delgados; reciben y devuelven DTOs, delegan en servicios. Los servicios se
  resuelven por inyección de dependencias (`IExcelService` incluido); ningún controlador instancia
  implementaciones directamente.
- **Services**: interfaz + implementación; mapeo manual entidad→DTO; `try/catch` que envuelve y
  relanza con `throw new Exception(...)`, perdiendo el tipo original.
- **Repositories**: `Repository<T>` expone `GetAllAsync`, `GetByIdAsync`, `FindAsync`, `AddAsync`,
  `UpdateAsync`, `DeleteAsync`, `SaveAsync` y `BeginTransactionAsync`. Las operaciones de escritura
  **solo marcan** la entidad: el servicio confirma con `SaveAsync`, que cubre todo lo pendiente del
  request en un viaje. `BeginTransactionAsync` devuelve `null` si el proveedor no soporta
  transacciones (el InMemory de las pruebas).
- **Flujos compuestos**: un cobro, un cierre de caja y un cambio o borrado de agenda médica abren
  una transacción con `BeginTransactionAsync` y confirman al final; si algo falla, el motor deshace
  todo. Son los métodos que escriben en más de una tabla.
- **DTOs**: un archivo por entidad, con variantes (`XDTO`, `XResponseDTO`, `XFullDTO`).
- **Filtros**: `NotFoundResultFilter` y `BadRequestResultFilter` (normalizan cuerpo de error).
- **Errores**: `ExceptionMiddleware` responde `{ code, message, traceId }` a toda excepción no
  controlada (`INTERNAL_ERROR` en 500, `UNAUTHORIZED` en 401). El mensaje de la excepción **no** sale
  al cliente: queda en Serilog con el mismo `traceId`, que es `HttpContext.TraceIdentifier`. Los
  filtros mantienen `{ message, details }` en 400 y 404.
- **Importación masiva**: cuando una fila no se puede guardar, `ExcelServices` devuelve
  `{ objeto, error }` con un motivo estable ("duplicado o referencia inexistente"); el mensaje del
  proveedor queda en el log. `POST /api/import/import/{modelo}` responde `200` con el resumen y sigue
  siendo el único endpoint que devuelve las filas rechazadas.
- **Logging**: Serilog a consola + `logs/log-.log` diario, retención 5 archivos / 10 MB.
- **Zona horaria**: la zona de negocio es `America/Argentina/Buenos_Aires` y se resuelve con
  `Utils/ArgentinaTime.cs` sobre un `TimeProvider` inyectado (`TimeProvider.System` registrado en
  DI); no se limpia la caché global de `TimeZoneInfo`. `FechaDePago`, reportes y el "hoy" de negocio
  usan la hora argentina; la auditoría mantiene `DateTime.UtcNow`.

---

## 11. Verificación ejecutada

### Build

```
dotnet build clinichm-api.sln
→ Compilación correcta. 0 advertencias, 0 errores (44 s)
```

### Pruebas

```
dotnet test clinichm-api.sln
→ Total: 446 · Superadas: 446 · Con error: 0
```

Los 5 fallos registrados en la auditoría original ya tienen causa corregida:

| Prueba | Causa | Corrección |
|---|---|---|
| `ImportDataControllerTest.CargarMasivo_ReturnsOkResult_WithSuccessMessage` | Ruta absoluta hardcodeada `C:\Clinichm-api\Mocks\Medicos_TestPlantilla.xlsx` | T1.3: fixtures en `clinichm-api.Tests/Mocks` copiados al output |
| `ExcelServicesTest.CargarMasivoExcel_ArchivoValido_CargaDatosCorrectamente` | Misma ruta absoluta | T1.3 |
| `MovimientoCajaServiceTests.GetByIdAsync_ExistingId_ReturnsMovimientoCajaDTO` | `NullReferenceException` en `MovimientoCajaService.GetByIdAsync` (M-BE-06) | T1.1 |
| `MovimientoCajaControllerTests.GetById_DeberiaTraerMovimientoCajaPorId` | Propagación del anterior | T1.1 |
| `MovimientoCajaControllerTests.Update_DeberiaActualizarMovimientoCaja` | Propagación del anterior | T1.1 |

Las pruebas de integración de `clinichm-api.Tests/Integration/` cubren los 12 escenarios de
aceptación de ADR-001 §12.

### Estado del árbol de trabajo

```
Rama: improve/etapa-0-critico, al cierre de T0.8
```

---

## 12. Despliegue

### Imagen

`Dockerfile` multi-stage: `dotnet/sdk:8.0` → `dotnet/aspnet:8.0`, publica `clinichm-api.csproj`,
expone 80, volumen `./logs:/app/logs`.

El proyecto de pruebas vive en `Tests/` y `clinichm-api.csproj` lo excluye del build, así que la
imagen no incluye xunit ni Moq.

### Base de datos

- `Migrations/` está versionado y `Program.cs` aplica las pendientes al arrancar.
- `clinichm-api/appsettings.Production.json` está versionado sin secretos; la cadena de conexión llega por
  `ConnectionStrings__DefaultConnection`.
- `docker-compose.yml` levanta `mysql:8.0.40` con `lower_case_table_names=1`, sin publicar `3306`
  fuera de la red de compose y sin desactivar `sql_mode` ni fijar `mysql_native_password` (se usan
  los valores por defecto de MySQL 8).

---

## 13. Puntos de mejora

Priorizados, con evidencia y propuesta, en [`mejoras.md`](./mejoras.md).
