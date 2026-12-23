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
| Cookie Authentication | 8.0.3 | Sesión con cookie `HttpOnly` |
| BCrypt.Net-Next | 4.0.3 | Hashing de contraseñas |
| Serilog | 4.2.0 | Logging estructurado |
| Swashbuckle (Swagger) | 6.6.2 | Documentación interactiva |
| ClosedXML | 0.104.2 | Generación de reportes Excel |
| Health Checks | 8.0.3 / 8.0.1 | Health checks de app y BD |
| xUnit + Moq + EF InMemory + Mvc.Testing | 2.5.3 / 4.20.70 / 8.0.3 | 429 pruebas (unitarias + integración), en `clinichm-api.Tests` |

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
│              Controllers (26)                    │  ← HTTP / DTOs
├─────────────────────────────────────────────────┤
│            Middleware (Errors + Auth)             │  ← Filtros globales
├─────────────────────────────────────────────────┤
│           Services (27 interfaces/impl.)          │  ← Lógica de negocio
├─────────────────────────────────────────────────┤
│         Repositories (9 genéricos/específicos)    │  ← Acceso a datos
├─────────────────────────────────────────────────┤
│        DbContext / EF Core (28 DbSets)            │  ← ORM (Code-First)
├─────────────────────────────────────────────────┤
│                  MySQL 8.0                        │  ← Base de datos
└─────────────────────────────────────────────────┘
```

- **Controllers** reciben/responden DTOs, nunca exponen entidades directamente
- **Autenticación** por cookie de sesión y **autorización** por políticas de capacidad, exigidas por defecto en todos los controladores
- **Services** contienen la lógica de negocio (interfaz + implementación)
- **Repositories** abstraen el acceso a datos (`IRepository<T>` genérico + repositorios específicos)
- **Inyección de dependencias** automática por convención de nombres via `ServiceCollectionExtensions`

---

## Estructura del proyecto

```
clinichm-api/
├── Controllers/             # 26 controladores REST
├── Services/                # Interfaces de servicios
│   └── Implements/          # 27 implementaciones concretas
├── Repositories/            # Capa de acceso a datos (9 interfaces, 9 implementaciones)
├── Models/                  # 30 modelos de persistencia (28 DbSet)
├── DTOs/                    # 28 archivos de DTOs
├── Data/                    # DbContext, SeedData, constraints
├── Middleware/               # ExceptionMiddleware
├── Utils/                   # AuthPolicies, CookieAuthEvents, PasswordHasher/Policy, filtros globales, EncryptionSettings
├── Extensions/              # DI registration (ServiceCollectionExtensions)
├── Migrations/              # Migraciones versionadas; se aplican al arrancar
├── Properties/              # launchSettings.json
├── Scripts/                 # check-secrets.ps1, verify-readme-inventory.ps1 y utilidades SQL/bash
├── Mocks/                   # Datos de prueba (Excel, JSON)
├── conf/                    # Configuración de dominio
│   └── toxinas.json
├── appsettings.json         # Configuración base (logging)
├── appsettings.Development.json
├── appsettings.Production.json
├── .devcontainer/           # Config DevContainer (en raíz del repo)
├── Dockerfile               # Build multi-stage
├── docker-compose.yml       # Orquestación producción
├── clinichm-api.csproj      # net8.0
└── clinichm-api.sln         # Solución VS 2022 (API + Tests)
```

El proyecto de pruebas `clinichm-api.Tests/` es hermano de `clinichm-api/` (vive fuera del proyecto
API) y reúne 71 archivos / 429 casos (xUnit + Moq + Mvc.Testing).

---

## Requisitos previos

- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)
- [MySQL 8.0](https://dev.mysql.com/downloads/) (local o contenedor)
- [Docker](https://www.docker.com/) (opcional, para DevContainer o producción)
- [VS Code + Dev Containers](https://code.visualstudio.com/docs/devcontainers/containers) (opcional)

---

## Configuración

La API usa la configuración estándar de ASP.NET Core: `appsettings.json` y
`appsettings.{Environment}.json` en la raíz del proyecto (content root), secretos de usuario en
Development (`UserSecretsId` `clinichm-api-dev`) y variables de entorno. Los secretos **no** viven
en el repositorio:

| Archivo | Propósito |
|---|---|
| `appsettings.json` | Configuración base (logging) |
| `appsettings.Development.json` | Serilog, WhatsApp, Dólar, CORS — sin credenciales |
| `appsettings.Production.json` | Overrides de producción — versionado, sin secretos |
| `conf/toxinas.json` | Configuración de dominio: valores unitarios de toxinas (botox, dysport, xeomin) |

En desarrollo, los secretos también pueden guardarse fuera del repositorio con
`dotnet user-secrets set "Clave" "Valor" --project clinichm-api`. El arranque no depende del
directorio de trabajo: `dotnet run --project clinichm-api` funciona desde cualquier carpeta.
El binario publicado usa su directorio de trabajo como content root; la imagen lo ejecuta desde
`/app`, donde `dotnet publish` deja `appsettings*.json` y `conf/toxinas.json`.

### Variables de entorno

`.env` es opcional: sin él, `docker compose up` usa credenciales locales con forma de marcador
(usuario `clinichm` y contraseñas `CHANGE_ME_LOCAL_*`) y un clon limpio arranca sin pasos
manuales. Para cambiarlas, copiar `.env.example` a `.env` (ignorado por Git) y completar cada
`CHANGE_ME`; en cualquier despliegue real hay que definirlas.

| Variable | Descripción |
|---|---|
| `ASPNETCORE_ENVIRONMENT` | `Development` o `Production` |
| `TZ` | Zona horaria (ej: `America/Argentina/Buenos_Aires`) |
| `ConnectionStrings__DefaultConnection` | Cadena de conexión MySQL |
| `Encryption__Key` / `Encryption__IV` | Clave e IV de AES, solo para el migrador de una pasada de filas heredadas; retirar cuando el reporte devuelva `remaining: 0` |
| `WhatsAppApi__AppSecret` | Secreto de la app de Meta; valida `X-Hub-Signature-256` en el webhook. Sin él, el webhook responde `401` |
| `MYSQL_ROOT_PASSWORD` / `MYSQL_PASSWORD` | Credenciales del contenedor MySQL |

Con Docker Compose, `.env` se carga con un `env_file` opcional: si no existe, el compose usa los
valores locales por defecto. Para `dotnet run` directo, cargar el archivo en la sesión:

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
docker compose up -d
```

Un clon limpio no necesita crear `.env`: el compose define credenciales locales con forma de
marcador (`CHANGE_ME_LOCAL_*`) y la cadena de conexión por defecto, y la API aplica las
migraciones al arrancar. Para usar otras credenciales, crear `.env` a partir de `.env.example`.

La API queda disponible en `http://localhost:8080`. MySQL no se publica en el host: queda accesible
solo dentro de la red de compose como `database:3306` (desde el host, `docker compose exec database
mysql ...` o un override local no versionado). Se mantienen los valores por defecto de MySQL 8
(`sql_mode` completo y `caching_sha2_password`).

---

## Autenticación y autorización

> **Estado real (verificado el 2026-12-07):** la sesión vive en una cookie `HttpOnly` y todos los
> controladores exigen autorización por política salvo login, liveness y webhook. El JWT y el header
> `X-API-KEY` fueron eliminados (Etapa 0, T0.6).
>
> El diseño completo está en [ADR-001](../docs/adr/ADR-001-autenticacion-y-autorizacion.md) y el
> detalle de ejecución en la [Etapa 0](../odd/tasks/etapa-0-contencion-seguridad.md).

### Situación actual

| Control | Implementado | Evidencia |
|---|---|---|
| Cookie de sesión `HttpOnly` | **Sí** | `Program.cs`, `Utils/CookieAuthEvents.cs` |
| Autorización exigida por defecto | **Sí** | `MapControllers().RequireAuthorization()` |
| Políticas de capacidad | **Sí** (8) | `Utils/AuthPolicies.cs` |
| Revocación por rotación de stamp | **Sí** | `CookieAuthEvents.ValidatePrincipal` |
| Header `X-API-KEY` global | **Eliminado** (T0.6) | `ApiKeyFilter` ya no existe |
| JWT emitido en login | **Eliminado** (T0.6) | `AuthServices` ya no existe |
| Contraseñas hasheadas | **Sí** (BCrypt, `workFactor` 12) | `Utils/PasswordHasher.cs` |
| Endpoint que devuelve la contraseña | **Eliminado** (T0.5) | Sin acción de lectura; el cambio usa `POST /api/auth/change-password` |
| Rate limiting de login | **Sí** (5/min por usuario e IP) | `Utils/LoginAttemptLimiter.cs`; responde `429` |
| Firma del webhook WhatsApp | **Sí** (HMAC-SHA256) | `Middleware/WhatsAppSignatureMiddleware.cs`; sin secreto falla cerrado |

### Política de contraseña

La regla vive en el servidor, en `Utils/PasswordPolicy.cs`: entre **12 y 128 caracteres**, sin
restringir el juego de caracteres. Se aplica en alta, edición y cambio de contraseña; una violación
devuelve `400` con `La contraseña debe tener entre 12 y 128 caracteres.`

El hash es BCrypt con `workFactor` 12 y prefijo `$2`. La verificación en tiempo de ejecución solo
acepta hashes BCrypt: una fila que todavía guarda el cifrado AES heredado **no autentica**. Ninguna
lectura devuelve la contraseña ni el hash.

### Migración de contraseñas heredadas

Las filas con cifrado AES se convierten antes de retirar la clave, con un migrador de una pasada que
descifra con `Encryption__Key`/`Encryption__IV`, rehashea a BCrypt y verifica el round-trip antes de
escribir. Si una sola fila falla, no escribe ninguna: o se convierten todas o ninguna.

```powershell
dotnet run --project clinichm-api -- --migrate-legacy-passwords
```

El reporte es JSON (`migrated`, `remaining`, `failures`, `succeeded`) y el código de salida es `0`
solo cuando `succeeded` es verdadero. Es idempotente: una segunda ejecución devuelve
`migrated: 0`. Tras confirmar `remaining: 0`, retirar `Encryption__Key` y `Encryption__IV` del
entorno y rotar la clave usada hasta entonces.

### Cookie de sesión

`POST /api/auth/login` valida credenciales y emite una cookie **`HttpOnly`** con `SameSite=Strict`:

| Entorno | Nombre | `Secure` |
|---|---|---|
| Producción | `__Host-clinichm` | `Always` |
| Desarrollo | `clinichm.dev` | `SameAsRequest` |

La sesión es deslizante con `ExpireTimeSpan` de **8 horas**; un claim `auth_time` impone un tope
absoluto de **12 horas**. Un `AbsoluteExpiration` adicional la corta aunque haya actividad.

```bash
curl --location 'http://localhost:5121/api/auth/login' \
--header 'Content-Type: application/json' \
--data '{
    "userName": "admin",
    "password": "admin111"
}'
```

Respuesta (`200`):

```json
{
    "id": 1,
    "userName": "admin",
    "nombre": "Admin",
    "apellido": "Sistema",
    "role": "Admin",
    "rolId": 1,
    "sucursalId": 1,
    "sucursal": "Flores",
    "permissions": ["Users.Manage", "Catalog.Manage", "..."]
}
```

El navegador guarda la cookie y la reenvía automáticamente; ninguna respuesta devuelve un token.
`GET /api/auth/me` reconstruye la sesión desde la cookie (lo usa el frontend al recargar) y
`POST /api/auth/logout` la revoca. Un `401` indica sesión ausente o expirada.

### Revocación

La cookie es autocontenida. Para invalidar copias ya emitidas se rota `Usuario.SecurityStamp` al
cambiar contraseña, cambiar rol, desactivar el usuario y en el logout. `CookieAuthEvents`
compara el claim `stamp` contra la base con una caché de 60 s, así que una sesión revocada deja de
servir como máximo en ese lapso.

### Roles y políticas

`Utils/AuthPolicies.cs` es la única fuente de verdad: cada política lista los roles que la
satisfacen y el rol sigue siendo dato (`Rol.Nombre`).

| Política | Roles |
|---|---|
| `Users.Manage` | Admin |
| `Catalog.Manage` | Admin |
| `Appointments.Manage` | Admin, Turnos, Recepcion |
| `Reception.Manage` | Admin, Recepcion |
| `Cash.Operate` | Admin, Caja |
| `Stock.Manage` | Admin, Stock |
| `Reports.Read` | Admin, Recepcion, Turnos, Caja, Stock |
| `Admin.Health` | Admin |

| Rol | Descripción |
|---|---|
| Admin | Acceso total |
| Recepcion | Recepción de pacientes |
| Turnos | Gestión de turnos |
| Caja | Movimientos y cierres de caja |
| Stock | Control de inventario |

Los únicos endpoints anónimos son `POST /api/auth/login`, `GET /api/health` (liveness) y
`GET|POST /api/webhook`. El detalle de salud (`GET /api/health/details`) exige `Admin.Health`.
El webhook no usa sesión: `GET` exige `hub.verify_token` y `POST` exige `X-Hub-Signature-256`
calculada con `WhatsAppApi:AppSecret`.

---

## Endpoints API

| Método | Path | Controlador |
|---|---|---|
| GET | `/api/health` | Health Check (liveness, anónimo) |
| GET | `/api/health/details` | Health Check detallado (`Admin.Health`) |
| POST | `/api/auth/login` | Inicio de sesión (anónimo) |
| POST | `/api/auth/logout` | Cierre de sesión |
| GET | `/api/auth/me` | Usuario de la sesión actual |
| POST | `/api/auth/change-password` | Cambio de contraseña propio |
| POST | `/api/auth/users/{id}/reset-password` | Reset administrativo (`Users.Manage`) |
| GET/POST/PUT/DELETE | `/api/Usuario` | Usuarios |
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
| GET/POST/PUT/DELETE | `/api/PagoDeComisiones` | Pago de comisiones |
| GET/POST/PUT/DELETE | `/api/RoleComision` | Roles de comisión |
| GET/POST/PUT/DELETE | `/api/AgendaMedica` | Agenda médica |
| GET/POST/PUT/DELETE | `/api/EstadosTurnos` | Estados de turno |
| GET/POST/PUT/DELETE | `/api/UsuarioAudit` | Auditoría de usuarios |
| GET/POST/PUT/DELETE | `/api/AuditStock` | Auditoría de stock |
| GET/POST/PUT/DELETE | `/api/MedicoTratamiento` | Médico-Tratamiento |
| GET/POST | `/api/webhook` | Webhook WhatsApp (`GET` verifica token; `POST` exige firma HMAC) |
| POST | `/api/ImportData` | Importación de datos |

---

## Base de datos

- **Motor:** MySQL 8.0
- **ORM:** Entity Framework Core 8.0 (Code-First)
- **Migraciones:** versionadas en `Migrations/` (`migrations_v1.0` con 29 tablas,
  `AddPasswordHash` y `AddSessionSecurityState`).
  `Program.cs` aplica las pendientes al arrancar, con reintentos mientras MySQL termina de iniciar.
  Un clon limpio crea el esquema sin pasos manuales. `appsettings.Production.json` también está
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

### Primer usuario administrador

No hay usuario sembrado: el primer administrador se crea por SQL con un hash BCrypt generado
localmente. La contraseña no viaja en texto plano ni se guarda fuera del hash.

1. Generar el hash dentro del devcontainer. El script necesita la ruta `/workspace` y compila con
   el SDK del contenedor; la contraseña se escribe sin eco y debe tener entre 12 y 128 caracteres:

   ```bash
   bash clinichm-api/Scripts/generar_hash_pass.sh
   ```

   Imprime una línea con el hash (`$2a$12$…`, 60 caracteres). Copiarla tal cual, sin comillas
   agregadas.

2. Insertar el usuario contra una base que ya aplicó las migraciones. `RolId = 1` es `Admin` y
   `SucursalID = 1` es `Flores` (ambos vienen del seed):

   ```sql
   INSERT INTO usuario
       (UserName, Nombre, Apellido, RolId, Celular, SucursalID, PasswordHash, Activo, SecurityStamp)
   VALUES
       ('superadmin', 'Super', 'Admin', 1, NULL, 1, '<hash>', 1, UUID());
   ```

3. Iniciar sesión con ese usuario. El valor ya es BCrypt, así que no requiere migración.

`SecurityStamp` es obligatorio (GUID de 36 caracteres) y rota al cambiar la contraseña o el rol;
`UUID()` de MySQL lo genera. La tabla aparece como `usuario` porque el compose fija
`lower_case_table_names=1`; el modelo la expone como `Usuario`.

### Constraints únicos

Se aplican índices únicos en: `UserName`, DNI de paciente/empleado, matrícula de médico, nombre de rol/estado/medio de pago/sucursal/tratamiento/categoría, etc.

---

## Pruebas

```bash
cd clinichm-api
dotnet test
```

El proyecto de pruebas vive en `clinichm-api.Tests/`, hermano del proyecto API, y la solución
`clinichm-api.sln` incluye ambos.

Framework: **xUnit** + **Moq** + **EF Core InMemory** + **Microsoft.AspNetCore.Mvc.Testing**.

**429 casos** entre servicios, controladores e integración de sesión.

### Estado de verificación

| Comprobación | Comando | Resultado |
|---|---|---|
| Build | `dotnet build clinichm-api.sln` | 0 advertencias, 0 errores |
| Pruebas | `dotnet test clinichm-api.sln` | 429 total (429 pasan, 0 fallan) |
| Integración | `dotnet test clinichm-api.sln --filter FullyQualifiedName~Integration` | 53/53 en verde |
| Inventario README | `pwsh -File Scripts/verify-readme-inventory.ps1` | 0 desviaciones (controladores, endpoints, servicios, repositorios, modelos, DTOs y pruebas) |

El proyecto de pruebas ya no forma parte del artefacto de producción: `dotnet publish` no incluye
`xunit`, `Moq` ni los fixtures de `Mocks/`.

El resto del estado y las mejoras priorizadas están en [`docs/`](../docs/README.md).

---

## Docker

### Producción

```bash
cp .env.example .env   # completar cada CHANGE_ME
docker-compose up -d
```

- **API:** `clinichm-api:80` (mapeado a `localhost:8080`)
- **MySQL:** `database:3306`, solo en la red de compose (sin puerto publicado en el host; usar
  `docker compose exec database mysql ...` o un override local no versionado)
- **Volumen:** `./../data/mysql` para persistencia
- **Red:** bridge por defecto (`clinichm-net`)
- **MySQL 8:** `--lower_case_table_names=1`; sin desactivar `sql_mode` ni cambiar el plugin de
  autenticación por defecto (`caching_sha2_password`)
- **Arranque:** el API espera a que MySQL pase su healthcheck y luego aplica las migraciones
  pendientes. El esquema queda creado en el primer arranque.
- **Health:** `GET http://localhost:8080/api/health` es anónimo y devuelve `200` con
  `{"status":"Healthy"}` cuando la API y MySQL responden. El detalle (`GET /api/health/details`)
  exige `Admin.Health`.

Verificación de referencia (2026-12-07): el esquema v1.0 más `AddPasswordHash` y
`AddSessionSecurityState` deja 29 tablas; `__EFMigrationsHistory` contiene
`20260629230013_migrations_v1.0`, `20261204030449_AddPasswordHash` y
`20261206070409_AddSessionSecurityState`. La migración de sesión agregó `SecurityStamp` (UUID, NOT NULL,
con backfill de filas heredadas) y `Activo` (default `1`); se probó sobre MySQL 8.0.40 con filas
legacy.

El `Dockerfile` usa build multi-stage:
1. `dotnet restore` + `dotnet publish` con `mcr.microsoft.com/dotnet/sdk:8.0`
2. Imagen final con `mcr.microsoft.com/dotnet/aspnet:8.0`, expone puerto 80
