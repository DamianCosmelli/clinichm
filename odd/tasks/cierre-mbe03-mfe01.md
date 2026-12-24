# Cierre de residuales — M-BE-03 y M-FE-01

Objetivo: cerrar M-BE-03 retirando el cifrado AES heredado, su migrador y sus claves, y cerrar M-FE-01 aceptando el CI vigente sin protección de rama (GitHub Free). Rama `improve/cierre-mbe03-mfe01`, base `improve/etapa-3-bajo` (`2a34414`). Runner: `dotnet test clinichm-api.sln` y `npm run test` (frontend sin cambios).

## Specs

- **S1** — Retirar el cifrado AES heredado y el migrador de una pasada porque no hay instancia productiva: "Dado que no hay en produccion una instancia de la aplicacion no es aplicable la tarea Ejecutar el migrador contra la base real". El login solo acepta hashes BCrypt; una fila con un valor no BCrypt no autentica; no quedan `EncryptionHelper`, `EncryptionSettings`, `LegacyPasswordMigration`, `--migrate-legacy-passwords` ni `Encryption__Key`/`Encryption__IV` en código, pruebas o `.env.example`.
- **S2** — Cerrar M-FE-01 con el CI y Vitest vigentes porque la protección de rama no aplica al plan gratuito: "dado que la cuenta de github, es free, no puede realizarse la protección de rama, asi que esa tarea no corresponde". Documentar la decisión y no prometer protección de rama.
- **S3** — Mantener la cobertura de regresión del rechazo de hashes no BCrypt sin depender de AES, y conservar las pruebas y el inventario de README en verde.
- **S4** — Actualizar `docs/mejoras.md`, `odd/etapas.md`, los documentos de etapa y la documentación técnica; verificar build, tests, inventario y ausencia de referencias activas a AES.

## Tasks

- [x] **T1** — Eliminar la infraestructura AES heredada y actualizar pruebas · S1, S3 · ruta inline directa · `4ef615e`
- [x] **T2** — Actualizar documentación y estados ODD · S2, S4 · ruta inline directa · commit de documentación de esta rama
- [x] **T3** — Verificar build, tests, inventario y referencias residuales · S1, S3, S4 · ruta inline directa + verificador independiente (ítems de riesgo 2 y 3) · commit de documentación de esta rama

## Log

- **L1** — 2026-12-24, autorización del usuario (verbatim): "Si, realiza eso. Dado que no hay en produccion una instancia de la aplicacion no es aplicable la tarea Ejecutar el migrador contra la base real. Por otro lado, dado que la cuenta de github, es free, no puede realizarse la protección de rama, asi que esa tarea no corresponde".
- **L2** — 2026-12-24, cambios en `improve/cierre-mbe03-mfe01`: se eliminaron `clinichm-api/Utils/EncryptionHelper.cs`, `clinichm-api/Utils/EncryptionSettings.cs`, `clinichm-api/Scripts/LegacyPasswordMigration.cs`, `clinichm-api.Tests/LegacyEncryptionFixture.cs` y `clinichm-api.Tests/LegacyPasswordMigrationTests.cs`; se quitó el registro de `Encryption` y la rama CLI en `Program.cs`; se retiraron `Encryption__Key`/`Encryption__IV` de ambos `.env.example`; `PasswordSecurityTests` conserva el rechazo de un valor no BCrypt con un texto heredado fijo. `UsuarioServices.PasswordMatches` solo acepta BCrypt.
- **L3** — Verificación inicial: `dotnet build clinichm-api\clinichm-api.sln -c Release --nologo -warnaserror` → 0 advertencias / 0 errores; `dotnet test ... -c Release --no-build` → **442/442** (72 archivos de prueba). `verify-readme-inventory.ps1` se ajustó a 72 archivos / 442 casos y se vuelve a ejecutar.
- **L4** — Riesgo: ítem 2 (seguridad: retiro de criptografía reversible y claves de contraseñas) e ítem 3 (contrato: eliminación de la opción CLI `--migrate-legacy-passwords`). Por eso se solicita verificación independiente además de las comprobaciones propias. Ruta inline sin trigger de writer (sin unidades paralelas ni backstop de contexto).
- **L5** — Verificación independiente (`gentle-ai-verify`): **S1–S4 `met`**, sin bloqueantes. Observado: build `0/0`; `dotnet test` **442/442**; `verify-readme-inventory.ps1` **72/442** (57 integración); `check-secrets.ps1` sobre 678 archivos rastreados OK; `npm run test` **27 archivos / 220 pruebas**; grep estático sin coincidencias en código/pruebas/configuración. Avisos no bloqueantes y preexistentes: un hash `$2…` malformado lanza excepción en lugar de rechazo limpio; `--migrate-legacy-passwords` ya no se maneja y cae como argumento desconocido; `.env` locales ignorados aún conservan claves AES (no se tocan por restricción del usuario); conteos/estados históricos en documentos de etapas anteriores. Los probes devueltos solapan la cobertura ya existente en `PasswordSecurityTests` y no se agregaron casos extra; el directorio temporal del verificador se eliminó.
