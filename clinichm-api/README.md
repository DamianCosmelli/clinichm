# ClinicHM API

![.NET](https://img.shields.io/badge/.NET-8.0-512BD4)
![MySQL](https://img.shields.io/badge/MySQL-8.0-4479A1)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED)

API RESTful para la gestión integral de una clínica médica: turnos, pacientes, médicos, caja, stock, cobros, comisiones y más.

> Documentación ampliada: [`docs/`](../docs/README.md) · Mejoras priorizadas: [`docs/mejoras.md`](../docs/mejoras.md) · Plan de ejecución ODD: [`odd/`](../odd/README.md)

---

## Tecnologías

| Tecnología | Versión | Propósito |
|---|---|---|
| .NET / ASP.NET Core | 8.0 (LTS) | Runtime y framework web |
| Entity Framework Core | 8.0.3 | ORM |
| MySQL (Pomelo) | 8.0.40 / 8.0.2 | Base de datos y provider |
| JWT Bearer | 8.0.3 | Autenticación por token |
| BCrypt.Net-Next | 4.0.3 | Hashing de contraseñas |
| Serilog | 4.2.0 | Logging estructurado |
| Swashbuckle (Swagger) | 6.6.2 | Documentación interactiva |
| ClosedXML | 0.104.2 | Generación de reportes Excel |
| Health Checks | 8.0.3 / 8.0.1 | Health checks de app y BD |
| xUnit + Moq + EF InMemory | 2.5.3 / 4.20.70 / 8.0.3 | 301 pruebas unitarias |

---

## Funcionalidades

- **Turnos** — Gestión completa de agenda de turnos con médicos
- **Pacientes** — ABM, búsqueda por DNI, filtros por médico
- **Médicos** — ABM de profesionales + asignación de tratamientos
- **Agenda Médica** — Horarios y disponibilidad por médico
- **Caja** — Movimientos, cierres de caja, medios de pago
- **Cobros** — Registro de cobros con notas, productos y tratamientos asociados
- **Stock** — Control de inventario, auditoría, transferencias, reporte Excel
- **Productos** — ABM con categorías
- **Comisiones** — Pago de comisiones por rol
- **Usuarios** — ABM, login/logout, cambio de contraseña, auditoría
- **Roles** — Control de acceso basado en roles (Admin, Recepcion, Turnos, Caja, Stock)
- **Recepción** — Registro de ingreso/egreso de pacientes con seguimiento de estado
- **WhatsApp** — Webhook para integración con Meta/WhatsApp Cloud API
- **Cotización Dólar** — Consulta del dólar blue Argentina vía DolarApi
- **Importación/Exportación** — Importar datos desde Excel, exportar stock
- **Turnos Afectados** — Historial de cambios y cancelaciones de turnos
- **Health Checks** — Endpoint de salud de la aplicación y BD
- **Auditoría** — Logs de acceso de usuarios y movimientos de stock
- **Vouchers** — Generación de comprobantes de pago

---

## Arquitectura

El proyecto sigue una arquitectura limpia por capas con inyección de dependencias automática:

```
┌─────────────────────────────────────────────────┐
│              Controllers (25)                    │  ← HTTP / DTOs
├─────────────────────────────────────────────────┤
│            Middleware (Auth + Errors)             │  ← Filtros globales
├─────────────────────────────────────────────────┤
│           Services (28 interfaces/impl.)          │  ← Lógica de negocio
├─────────────────────────────────────────────────┤
│         Repositories (9 genéricos/específicos)    │  ← Acceso a datos
├─────────────────────────────────────────────────┤
│        DbContext / EF Core (28 DbSets)            │  ← ORM (Code-First)
├─────────────────────────────────────────────────┤
│                  MySQL 8.0                        │  ← Base de datos
└─────────────────────────────────────────────────┘
```

- **Controllers** reciben/responden DTOs, nunca exponen entidades directamente
- **Middleware** intenta validar el JWT y exige la API Key; la autorización por roles todavía no está implementada
- **Services** contienen la lógica de negocio (interfaz + implementación)
- **Repositories** abstraen el acceso a datos (`IRepository<T>` genérico + repositorios específicos)
- **Inyección de dependencias** automática por convención de nombres via `ServiceCollectionExtensions`

---

## Estructura del proyecto

```
clinichm-api/
├── Controllers/             # 25 controladores REST
├── Services/                # Interfaces de servicios
│   └── Implements/          # 28 implementaciones concretas
├── Repositories/            # Capa de acceso a datos (9 interfaces, 9 implementaciones)
├── Models/                  # 30 modelos de persistencia (28 DbSet)
├── DTOs/                    # 26 archivos de DTOs
├── Data/                    # DbContext, SeedData, constraints
├── Middleware/               # AuthenticationMiddleware, ExceptionMiddleware
├── Utils/                   # Filtros globales (ApiKey, BadRequest, NotFound), EncryptionHelper
├── Extensions/              # DI registration (ServiceCollectionExtensions)
├── Migrations/              # Migraciones versionadas; se aplican al arrancar
├── Tests/                   # 50 archivos / 301 casos (xUnit + Moq) - anidado en el proyecto API
├── Properties/              # launchSettings.json
├── Scripts/                 # Scripts de utilidad (SQL, bash)
├── Mocks/                   # Datos de prueba (Excel, JSON)
├── conf/                    # Archivos de configuración
│   ├── appsettings.json
│   ├── appsettings.Development.json
│   ├── appsettings.Production.json
│   ├── AuthRole.json
│   └── toxinas.json
├── .devcontainer/           # Config DevContainer (en raíz del repo)
├── Dockerfile               # Build multi-stage
├── docker-compose.yml       # Orquestación producción
├── clinichm-api.csproj      # net8.0
└── clinichm-api.sln         # Solución VS 2022 (API + Tests)
```

---

## Requisitos previos

- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [MySQL 8.0](https://dev.mysql.com/downloads/) (local o contenedor)
- [Docker](https://www.docker.com/) (opcional, para DevContainer o producción)
- [VS Code + Dev Containers](https://code.visualstudio.com/docs/devcontainers/containers) (opcional)

---

## Configuración

Los secretos **no** viven en el repositorio. `conf/` solo contiene configuración no sensible:

| Archivo | Propósito |
|---|---|
| `appsettings.json` | Configuración base (logging) |
| `appsettings.Development.json` | Serilog, WhatsApp, Dólar, CORS — sin credenciales |
| `appsettings.Production.json` | Overrides de producción — **no versionado** (se inyecta por entorno) |
| `AuthRole.json` | Mapeo de controladores/métodos → roles permitidos |
| `toxinas.json` | Valores unitarios de toxinas (botox, dysport, xeomin) |

### Variables de entorno

Copiar `.env.example` a `.env` (ignorado por Git) y completar cada `CHANGE_ME`:

| Variable | Descripción |
|---|---|
| `ASPNETCORE_ENVIRONMENT` | `Development` o `Production` |
| `TZ` | Zona horaria (ej: `America/Argentina/Buenos_Aires`) |
| `ConnectionStrings__DefaultConnection` | Cadena de conexión MySQL |
| `Jwt__SecretKey` | Clave de firma JWT (mínimo 32 caracteres) |
| `ApiSettings__ApiKey` | Valor esperado del header `X-API-KEY` |
| `Encryption__Key` / `Encryption__IV` | Clave e IV de AES, solo para verificar filas heredadas durante la migración a BCrypt |
| `MYSQL_ROOT_PASSWORD` / `MYSQL_PASSWORD` | Credenciales del contenedor MySQL |

Con Docker Compose, `.env` se carga con `env_file`. Para `dotnet run` directo, cargar el archivo en la sesión:

```powershell
. .\Scripts\dev-env.ps1
dotnet run
```

### Verificación de secretos

`Scripts/check-secrets.ps1` falla si un archivo rastreado contiene una credencial. Para ejecutarlo antes de cada commit:

```powershell
git config core.hooksPath .githooks
pwsh -File .\Scripts\check-secrets.ps1
```

---

## Ejecución

### 1. Directa (local)

```bash
dotnet restore
dotnet build
dotnet run
```

La API se levanta en `http://localhost:5121` (perfil Development).  
Swagger disponible en `/swagger`.

### 2. DevContainer (VS Code)

El DevContainer está configurado en la raíz del repositorio (`.devcontainer/`).  
Levanta .NET SDK + MySQL 8 automáticamente. Dentro del contenedor:

```bash
dotnet run
```

### 3. Docker Compose (producción)

```bash
docker-compose up -d
```

La API queda disponible en `http://localhost:8080` y MySQL en `localhost:3306`.

---

## Autenticación y autorización

> **Estado real (verificado el 2026-12-03):** la autorización del servidor **no está implementada**.
> No existe ningún atributo `[Authorize]` en los 25 controladores y `conf/AuthRole.json` contiene
> objetos vacíos. El único control es el header `X-API-KEY`, y su valor viaja dentro del bundle del
> frontend. El JWT se emite en el login pero **no se exige** y el frontend nunca lo envía.
>
> El rediseño está especificado en [ADR-001](../docs/adr/ADR-001-autenticacion-y-autorizacion.md) y
> planificado en la [Etapa 0](../odd/tasks/etapa-0-contencion-seguridad.md).

### Situación actual

| Control | Implementado | Evidencia |
|---|---|---|
| Header `X-API-KEY` global | Sí | `Utils/ApiKeyFilter.cs` |
| JWT emitido en login | Sí | `POST /api/Usuario/login` |
| JWT exigido por el servidor | **No** | 0 atributos `[Authorize]` |
| Matriz de roles del servidor | **No** | `conf/AuthRole.json` vacío |
| Contraseñas hasheadas | **Sí** (BCrypt, `workFactor` 12) | `Utils/PasswordHasher.cs` |
| Endpoint que devuelve la contraseña | **Eliminado** (T0.5) | Sin acción de lectura; el cambio usa `POST api/Usuario/cambiarpass` |

### Política de contraseña

La regla vive en el servidor, en `Utils/PasswordPolicy.cs`: entre **12 y 128 caracteres**, sin
restringir el juego de caracteres. Se aplica en alta, edición y cambio de contraseña; una violación
devuelve `400` con `La contraseña debe tener entre 12 y 128 caracteres.`

El hash es BCrypt con `workFactor` 12 y prefijo `$2`. Las filas que todavía guardan el cifrado AES
heredado se verifican con la clave de `Encryption__Key` y se reescriben como BCrypt en el primer
login correcto; ninguna lectura devuelve la contraseña ni el hash.

### API Key (global)

Toda request debe incluir el header `X-API-KEY` con el valor de `ApiSettings__ApiKey` (o `ApiSettings:ApiKey` en configuración). El valor ya no está versionado.

> Este valor se incrusta en el bundle del frontend, así que cualquiera que abra la aplicación puede
> leerlo. Es la razón por la que la Etapa 0 lo retira del navegador.

### JWT Bearer Token
El login se realiza mediante:

```bash
curl --location 'http://localhost:5121/api/Usuario/login' \
--header 'Content-Type: application/json' \
--data '{
    "userName": "admin",
    "password": "admin111"
}'
```

Respuesta:

```json
{
    "token": "eyJhbGciOiJIUzI1NiIs..."
}
```

El token se devuelve, pero **hoy no se valida en el servidor**: ningún endpoint lo exige. Enviarlo
no cambia el resultado.

```bash
curl --location 'http://localhost:5121/api/Rol' \
--header 'Authorization: Bearer eyJhbGciOiJIUzI1NiIs...' \
--header 'X-API-KEY: <api-key>'
```

### Roles disponibles

| Rol | Descripción |
|---|---|
| Admin | Acceso total |
| Recepcion | Recepción de pacientes |
| Turnos | Gestión de turnos |
| Caja | Movimientos y cierres de caja |
| Stock | Control de inventario |

### Control de acceso por roles (`AuthRole.json`)

> El archivo versionado está **vacío**: no aplica ningún rol. El bloque siguiente muestra el formato
> esperado, no la configuración vigente.

```json
{
    "RolController": {
        "GetAll": ["Admin"]
    },
    "SucursalesController": {
        "*": ["Admin"]
    }
}
```

- Si un controlador/método no está en el JSON, es de **acceso público** (autenticado vía API Key)
- `"*"` aplica el rol a todos los métodos del controlador
- Con el archivo vacío, la matriz no bloquea ninguna petición

---

## Endpoints API

| Método | Path | Controlador |
|---|---|---|
| GET | `/api/health` | Health Check |
| GET/POST/PUT/DELETE | `/api/Usuario` | Usuarios + login/logout |
| GET/POST/PUT/DELETE | `/api/Rol` | Roles |
| GET/POST/PUT/DELETE | `/api/Pacientes` | Pacientes |
| GET/POST/PUT/DELETE | `/api/Turnos` | Turnos |
| GET/POST/PUT/DELETE | `/api/Medicos` | Médicos |
| GET/POST/PUT/DELETE | `/api/Tratamientos` | Tratamientos |
| GET/POST/PUT/DELETE | `/api/Stock` | Stock |
| GET/POST/PUT/DELETE | `/api/Producto` | Productos |
| GET/POST/PUT/DELETE | `/api/CategoriaProd` | Categorías de producto |
| GET/POST/PUT/DELETE | `/api/Empleado` | Empleados |
| GET/POST/PUT/DELETE | `/api/Sucursales` | Sucursales |
| GET/POST/PUT/DELETE | `/api/RecepcionPacientes` | Recepción de pacientes |
| GET/POST/PUT/DELETE | `/api/CierreCaja` | Cierre de caja |
| GET/POST/PUT/DELETE | `/api/MovimientoCaja` | Movimientos de caja |
| GET/POST/PUT/DELETE | `/api/MedioDePago` | Medios de pago |
| GET/POST/PUT/DELETE | `/api/Cobros` | Cobros |
| GET/POST/PUT/DELETE | `/api/PagoDeComisiones` | Pago de comisiones |
| GET/POST/PUT/DELETE | `/api/RoleComision` | Roles de comisión |
| GET/POST/PUT/DELETE | `/api/AgendaMedica` | Agenda médica |
| GET/POST/PUT/DELETE | `/api/EstadosTurnos` | Estados de turno |
| GET/POST/PUT/DELETE | `/api/UsuarioAudit` | Auditoría de usuarios |
| GET/POST/PUT/DELETE | `/api/AuditStock` | Auditoría de stock |
| GET/POST/PUT/DELETE | `/api/MedicoTratamiento` | Médico-Tratamiento |
| GET/POST | `/api/webhook` | Webhook WhatsApp |
| POST | `/api/ImportData` | Importación de datos |

---

## Base de datos

- **Motor:** MySQL 8.0
- **ORM:** Entity Framework Core 8.0 (Code-First)
- **Migraciones:** versionadas en `Migrations/` (migración inicial `migrations_v1.0`, 29 tablas).
  `Program.cs` aplica las pendientes al arrancar, con reintentos mientras MySQL termina de iniciar.
  Un clon limpio crea el esquema sin pasos manuales. `conf/appsettings.Production.json` también está
  versionado y no contiene secretos; la cadena de conexión llega por entorno.

> **Volúmenes existentes:** si una base se creó antes de versionar las migraciones (por ejemplo el
> volumen de desarrollo `.devcontainer/mysql-data`), las tablas existen pero no hay historial de
> migraciones y `Database.Migrate()` fallará con "table already exists". En ese caso hay que recrear
> el volumen o registrar la migración como aplicada (`dotnet ef database update` sobre una base
> vacía, o insertar la fila en `__EFMigrationsHistory`).

### Seed data

Al iniciar por primera vez, la base se puebla con datos iniciales:
- Roles (Admin, Recepcion, Turnos, Caja, Stock)
- Medios de pago (6 tipos)
- Estados de turno (5 estados)
- Roles de comisión (3 tipos)
- Sucursales (Flores, Lomas)
- TipoMovimiento (Cobro, Retiro)
- Categorías de producto (5 categorías)
- Médico por defecto ("Equipo Medico")

### Constraints únicos

Se aplican índices únicos en: `UserName`, DNI de paciente/empleado, matrícula de médico, nombre de rol/estado/medio de pago/sucursal/tratamiento/categoría, etc.

---

## Pruebas

```bash
dotnet test Tests/Tests.csproj
```

O desde la raíz de la solución:

```bash
dotnet test
```

Framework: **xUnit** + **Moq** + **EF Core InMemory**.  
50 archivos de prueba con **301 casos** distribuidos entre servicios y controladores.

### Estado de verificación

| Comprobación | Comando | Resultado |
|---|---|---|
| Build | `dotnet build clinichm-api.sln` | 0 advertencias, 0 errores |
| Pruebas | `dotnet test Tests/Tests.csproj` | 301 total · 296 pasan · 5 fallan |

Los 5 fallos tienen causa identificada: 2 pruebas usan la ruta absoluta
`C:\Clinichm-api\Mocks\Medicos_TestPlantilla.xlsx` y 3 caen por un `NullReferenceException` real en
`MovimientoCajaService.GetByIdAsync`. Se corrigen en la
[Etapa 1](../odd/tasks/etapa-1-estabilizacion.md). El resto del estado y las mejoras priorizadas
están en [`docs/`](../docs/README.md).

---

## Docker

### Producción

```bash
cp .env.example .env   # completar cada CHANGE_ME
docker-compose up -d
```

- **API:** `clinichm-api:80` (mapeado a `localhost:8080`)
- **MySQL:** `database:3306` (mapeado a `localhost:3306`)
- **Volumen:** `./../data/mysql` para persistencia
- **Red:** bridge por defecto
- **Arranque:** el API espera a que MySQL pase su healthcheck y luego aplica las migraciones
  pendientes. El esquema queda creado en el primer arranque.
- **Health:** `GET http://localhost:8080/api/health` con el header `X-API-KEY`. Devuelve `200` con
  `{"status":"Healthy"}` cuando la API y MySQL responden. Hasta T0.6 el endpoint exige la API key;
  después quedará anónimo.

Verificación de referencia (2026-12-04): el esquema v1.0 más `AddPasswordHash` deja 29 tablas;
`__EFMigrationsHistory` contiene `20260629230013_migrations_v1.0` y
`20261204030449_AddPasswordHash`. La migración conservó una contraseña AES sembrada, la reescribió
como BCrypt en el primer login y eliminó la columna `Password`.

El `Dockerfile` usa build multi-stage:
1. `dotnet restore` + `dotnet publish` con `mcr.microsoft.com/dotnet/sdk:8.0`
2. Imagen final con `mcr.microsoft.com/dotnet/aspnet:8.0`, expone puerto 80
