# Backend — ClinicHM API

Documentación técnica del servicio `clinichm-api` (.NET 8 / ASP.NET Core + EF Core + MySQL).

> Verificado el 2026-12-02 sobre la rama `Refactor` (idéntica a `origin/develop`, commit `6a8d690`).
> Resultados de build y tests en la sección [Verificación](#11-verificación-ejecutada).

---

## 1. Resumen

API REST monolítica que expone los módulos operativos de una clínica: turnos y agenda médica,
pacientes y recepción, caja y cobros, comisiones, stock y productos, empleados, sucursales,
usuarios/roles, auditoría, reportes Excel, integración WhatsApp y cotización del dólar.

- **135 endpoints** distribuidos en **25 controladores**.
- **28 entidades** EF Core (Code-First) en **un único `DbContext`**.
- **28 servicios** de aplicación y **9 repositorios** (1 genérico + 8 específicos).
- **295 pruebas** xUnit (290 pasan, 5 fallan).
- Organización en capas lógicas dentro de **un solo proyecto** (no hay proyectos separados de dominio/infraestructura).

---

## 2. Stack tecnológico

| Componente | Versión | Uso |
|---|---|---|
| ASP.NET Core | net8.0 (LTS) | Framework web, DI, middleware |
| Entity Framework Core | 8.0.3 | ORM |
| Pomelo.EntityFrameworkCore.MySql | 8.0.2 | Provider MySQL |
| MySQL | 8.0.x | Base de datos |
| JWT Bearer | 8.0.3 | Emisión/validación de tokens |
| BCrypt.Net-Next | 4.0.3 | Dependencia instalada, **no utilizada** (ver §9) |
| Serilog | 4.2.0 | Logging a consola + archivo rotativo |
| Swashbuckle | 6.6.2 | Swagger UI |
| ClosedXML | 0.104.2 | Importación/exportación Excel |
| HealthChecks + AspNetCore.HealthChecks.MySql | 8.0.3 / 8.0.1 | `/api/health` |
| xUnit + Moq + EF InMemory | 2.5.3 / 4.20.70 / 8.0.3 | Pruebas (referenciadas **también** desde el proyecto API) |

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
dotnet test Tests/Tests.csproj
```

### Docker

```bash
cd clinichm-api
docker-compose up -d
```

API en `http://localhost:8080`, MySQL en `localhost:3306`.

---

## 4. Arquitectura

### Capas (dentro de un único proyecto)

```
┌──────────────────────────────────────────────────────────┐
│ Controllers (25)          HTTP, Binding, DTO in/out      │
├──────────────────────────────────────────────────────────┤
│ Middleware / Filters      Exception, Auth, ApiKey,       │
│                           NotFound, BadRequest           │
├──────────────────────────────────────────────────────────┤
│ Services (28)             Lógica de negocio              │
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
  → UseAuthentication        ← valida JWT si viene en Authorization
  → AuthenticationMiddleware ← RBAC por AuthRole.json (hoy inerte)
  → UseAuthorization
  → ApiKeyFilter (filtro global) ← exige X-API-KEY salvo [Authorize]/[AllowAnonymous]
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
├── Services/             28 interfaces (I*Service.cs)
│   └── Implements/       28 implementaciones
├── Repositories/         IRepository<T> + Repository<T> + 8 repositorios específicos
├── Models/               30 modelos de persistencia (28 expuestos como DbSet)
├── DTOs/                 27 contratos de entrada/salida
├── Data/                 AppDbContext, SeedData, UniqueConstraintsConfig, CapitalizeStringConverter
├── Middleware/           ExceptionMiddleware, AuthenticationMiddleware
├── Utils/                ApiKeyFilter, NotFoundFilter, BadRequestFilter, EncryptionHelper, JsonDecimalConvert
├── Extensions/           ServiceCollectionExtensions (registro DI)
├── Migrations/           No versionado en Git (ver §12)
├── Tests/                Proyecto xUnit anidado dentro del proyecto API
├── conf/                 appsettings*.json, AuthRole.json, toxinas.json, EncrytionSettings.cs
├── Scripts/              datamodelDB.sql + scripts bash de datos/healthcheck
├── Mocks/                Excel/JSON de prueba
├── logs/                 Salida de Serilog (ignorado en Git)
├── Program.cs            Composición raíz (config, DI, pipeline)
├── Dockerfile            Multi-stage
└── docker-compose.yml    API + MySQL
```

> Nota: `conf/EncrytionSettings.cs` está dentro de `conf/` y su nombre tiene un typo (`Encrytion`).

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
| `MovimientoCajaController` | `api/MovimientoCaja` | 7 | Movimientos, retiros y export |
| `PacientesController` | `api/Pacientes` | 9 | ABM, búsqueda DNI, filtros clínicos |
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
| `UsuarioController` | `api/Usuario` | 9 | ABM, login/logout, cambio de clave |
| `WhatsAppWebhookController` | `api/webhook` | 2 | Webhook Meta/WhatsApp Cloud API |

**Total: 135 endpoints.**

---

## 8. Seguridad y autenticación (comportamiento real)

El esquema implementado tiene tres mecanismos superpuestos:

1. **API Key (global, activo)** — `Utils/ApiKeyFilter.cs`
   Se aplica a todos los endpoints y compara el header `X-API-KEY` contra
   `ApiSettings:ApiKey` de `conf/appsettings.Development.json`. Se omite solo si el endpoint tiene
   `[Authorize]` o `[AllowAnonymous]`.

2. **JWT (emitido, no exigido)** — `Services/Implements/AuthServices.cs`
   `POST api/Usuario/login` valida credenciales y emite un token HS256 (1 h) con claims
   `Name`, `Role`, `RolID`, `UsuarioId`, `Sucursal`, `SucursalId`.
   `Program.cs` configura `AddAuthentication().AddJwtBearer(...)` con issuer/audience `clinichm_api`.
   **No existe ningún atributo `[Authorize]` en los 25 controladores**, por lo que la validación
   JWT nunca se activa como requisito de acceso.

3. **RBAC por archivo (inerte)** — `Middleware/AuthenticationMiddleware.cs`
   Lee `conf/AuthRole.json` (`{ "Controlador": { "Accion": ["Rol", ...] } }`) y responde 401/403.
   El archivo versionado contiene únicamente tres controladores con objetos vacíos, de modo que
   la matriz de permisos está efectivamente deshabilitada.

### Consecuencia operativa

Hoy el control de acceso real es: **quien tenga la API Key accede a todo el API**. La API Key se
distribuye al frontend en tiempo de build (`VITE_API_KEY`), por lo que termina embebida en el
bundle público. El rol del usuario solo se aplica en el cliente (React), no en el servidor.
El detalle y la propuesta de corrección están en [`mejoras.md`](./mejoras.md) (M-BE-01).

### Contraseñas

- Almacenamiento: BCrypt con `workFactor` 12 y prefijo `$2` (`Utils/PasswordHasher.cs`).
- Login: `UsuarioServices` verifica el hash BCrypt; las filas heredadas con cifrado AES se
  verifican con `Encryption__Key` y se reescriben como BCrypt en el primer login correcto (ventana
  de migración). Ver detalle en `docs/mejoras.md` (M-BE-03).
- Política: entre 12 y 128 caracteres, sin restringir el juego de caracteres (`Utils/PasswordPolicy.cs`);
  se aplica en alta, edición y cambio de contraseña.
- No existe endpoint que devuelva la contraseña ni el hash. El cambio de contraseña es
  `POST api/Usuario/cambiarpass` (requiere la contraseña actual). El antiguo endpoint de consulta
  se eliminó en T0.5 (M-BE-02).

---

## 9. Configuración

La configuración vive en `conf/` y se carga limpiando las fuentes por defecto
(`Program.cs:46-53`):

```csharp
builder.Configuration.Sources.Clear();
builder.Configuration
    .SetBasePath(Path.Combine(Directory.GetCurrentDirectory(), "conf"))
    .AddJsonFile("appsettings.json", optional: false, reloadOnChange: true)
    .AddJsonFile($"appsettings.{env}.json", optional: true, reloadOnChange: true)
    .AddEnvironmentVariables();
```

| Archivo | Estado en Git | Contenido |
|---|---|---|
| `conf/appsettings.json` | versionado | Solo `Logging` |
| `conf/appsettings.Development.json` | **versionado** | ConnectionString, `Jwt:SecretKey`, `Encryption:Key/IV`, `ApiSettings:ApiKey`, `WhatsAppApi`, `DolarApi`, `AllowedOrigins: ["*"]` |
| `conf/appsettings.Production.json` | **no versionado** | Overrides de producción |
| `conf/AuthRole.json` | versionado | Matriz RBAC (vacía hoy) |
| `conf/toxinas.json` | versionado | Valores unitarios de toxinas |

Variables de entorno relevantes: `ASPNETCORE_ENVIRONMENT`, `TZ`.

> El fichero `appsettings.Production.json` está en `.gitignore` y `docker-compose.yml` no inyecta
> `ConnectionStrings__DefaultConnection`: un despliegue desde el repositorio no arranca sin ese
> archivo colocado a mano. Ver M-BE-08.

---

## 10. Convenciones de código

- **Controllers**: delgados; reciben y devuelven DTOs, delegan en servicios. Algunos controladores
  instancian servicios directamente (`new ExcelServices(_context)`, `ImportDataController.cs:19`),
  rompiendo la inyección de dependencias.
- **Services**: interfaz + implementación; mapeo manual entidad→DTO; `try/catch` que envuelve y
  relanza con `throw new Exception(...)`, perdiendo el tipo original.
- **Repositories**: `Repository<T>` expone `GetAllAsync`, `GetByIdAsync`, `FindAsync`, `AddAsync`,
  `UpdateAsync`, `DeleteAsync`; **cada operación llama a `SaveChangesAsync`** (no hay unidad de trabajo).
- **DTOs**: un archivo por entidad, con variantes (`XDTO`, `XResponseDTO`, `XFullDTO`).
- **Filtros**: `ApiKeyFilter` (autorización global), `NotFoundResultFilter` y
  `BadRequestResultFilter` (normalizan cuerpo de error).
- **Logging**: Serilog a consola + `logs/log-.log` diario, retención 5 archivos / 10 MB.
- **Zona horaria**: se obtiene `America/Argentina/Buenos_Aires` al arrancar y se limpia la caché
  de zonas horarias (efecto global en el proceso).

---

## 11. Verificación ejecutada

### Build

```
dotnet build clinichm-api.sln
→ Compilación correcta. 0 advertencias, 0 errores (44 s)
```

### Pruebas

```
dotnet test Tests/Tests.csproj
→ Total: 295 · Superadas: 290 · Con error: 5
```

Fallos y causa raíz:

| Prueba | Causa |
|---|---|
| `ImportDataControllerTest.CargarMasivo_ReturnsOkResult_WithSuccessMessage` | Ruta absoluta hardcodeada `C:\Clinichm-api\Mocks\Medicos_TestPlantilla.xlsx` (`Tests/ImportDataControllerTest.cs:38`) — no existe en esta máquina |
| `ExcelServicesTest.CargarMasivoExcel_ArchivoValido_CargaDatosCorrectamente` | Misma ruta absoluta (`Tests/ExcelServicesTest.cs:62`) |
| `MovimientoCajaServiceTests.GetByIdAsync_ExistingId_ReturnsMovimientoCajaDTO` | `NullReferenceException` real en `MovimientoCajaService.cs:84-85` (ver M-BE-06) |
| `MovimientoCajaControllerTests.GetById_DeberiaTraerMovimientoCajaPorId` | Propagación del anterior |
| `MovimientoCajaControllerTests.Update_DeberiaActualizarMovimientoCaja` | Propagación del anterior |

Los 5 fallos son **reproducibles y deterministas**: 2 por pruebas no portables, 3 por un defecto de
producto en `GetByIdAsync`.

### Estado del árbol de trabajo

```
Rama: Refactor (== origin/develop, 9 commits por delante de origin/main)
Cambios sin commitear: AGENTS.md (eliminado), opencode.json (eliminado)
```

---

## 12. Despliegue

### Imagen

`Dockerfile` multi-stage: `dotnet/sdk:8.0` → `dotnet/aspnet:8.0`, publica `clinichm-api.csproj`,
expone 80, volumen `./logs:/app/logs`.

Incluye el workaround `RUN rm -rf Tests` (línea 11) porque el proyecto de pruebas está **dentro**
del proyecto API y sus dependencias (`xunit`, `Moq`, `EF InMemory`) están declaradas también en
`clinichm-api.csproj`. Consecuencia verificada: `clinichm-api.deps.json` publica `xunit 2.5.3`.

### Base de datos

- `Migrations/` está **ignorado por Git** (`.gitignore` y `.dockerignore`), por lo que un clon
  limpio no puede ejecutar `dotnet ef database update`.
- El esquema de referencia disponible es `Scripts/datamodelDB.sql`.
- `docker-compose.yml` levanta `mysql:8.0.40` con `lower_case_table_names=1` y `sql_mode=""`.

---

## 13. Puntos de mejora

Priorizados, con evidencia y propuesta, en [`mejoras.md`](./mejoras.md).
