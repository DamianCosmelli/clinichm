# Etapa 3 — Pulido y endurecimiento continuo (Bajo)

| Campo | Valor |
|---|---|
| Rama | `improve/etapa-3-bajo` |
| Base | rama que contiene `odd/` |
| Severidad | Bajo |
| Documentos fuente | [`docs/mejoras.md`](../../docs/mejoras.md) |
| Depende de | Etapas 0, 1 y 2 |
| Estado | `planificado` |

---

## Objetivo

Cerrar la deuda de documentación, consistencia y presentación que no bloquea la operación pero
degrada la experiencia y el mantenimiento. Ningún ítem de esta etapa introduce riesgo funcional
relevante.

---

## Criterio de salida

- [ ] El inventario de controladores, endpoints y pruebas de cada README coincide con el código.
- [ ] CI falla si cambia el inventario de controladores sin actualizar la tabla del README.
- [ ] `grep -rn "usario\|EncrytionSettings" clinichm-api` → 0 coincidencias.
- [ ] Los mensajes de error de usuario están en español neutro y son consistentes.
- [ ] MySQL no publica `3306` fuera de la red de compose; no se desactiva `sql_mode`.
- [ ] `grep -rn "ClearCachedData" clinichm-api` → 0 coincidencias.
- [ ] `logo-chm.png` servido en WebP/AVIF y por debajo de 100 kB.
- [ ] Existen `LoadingState`, `EmptyState` y `ErrorState` reutilizados por los módulos principales.

---

## Fallos conocidos de la línea base

Ninguno.

---

## Specs

### S1 — Documentación verificada por CI

Los README de `clinichm-api/` y `clinichm-ui/` describen el estado real: cantidad de controladores,
endpoints, pruebas y módulos. Una verificación automática falla si el inventario cambia sin que la
documentación lo refleje.

### S2 — Nombres y mensajes consistentes

No quedan typos en nombres de archivo, clase ni mensajes de usuario. Los identificadores de código
permanecen en inglés; los mensajes visibles, en español neutro.

### S3 — Superficie de infraestructura mínima

MySQL no se publica fuera de la red de compose. No se desactiva `sql_mode` ni se usa
`mysql_native_password` sin motivo documentado.

### S4 — Zona horaria sin estado global

No se limpia la caché global de `TimeZoneInfo`. El manejo de fechas usa `DateTimeOffset`/`TimeProvider`
con la zona explícita y `DateTime.UtcNow` en persistencia.

### S5 — Assets optimizados

Las imágenes grandes se sirven en formato moderno, con `srcset` cuando corresponde, y las que no
entran en el bundle se mueven a `public/`.

### S6 — Estados de UI homogéneos

Carga, vacío y error usan componentes comunes; ningún hook inventa su propio indicador.

---

## Tasks

- [ ] **T3.1** — READMEs verificados y control de inventario en CI · S1 · M-BE-21 · `parcial`
- [ ] **T3.2** — Nombres y mensajes consistentes · S2 · M-BE-22 · `pendiente`
- [ ] **T3.3** — Superficie de infraestructura mínima · S3 · M-BE-23 · `pendiente`
- [ ] **T3.4** — Zona horaria sin estado global · S4 · M-BE-24 · `pendiente`
- [ ] **T3.5** — Assets optimizados · S5 · M-FE-13 · `pendiente`
- [ ] **T3.6** — Estados de carga, vacío y error · S6 · M-FE-14 · `pendiente`

### T3.1 — READMEs verificados y control de inventario en CI

- **Spec:** S1 · **Hallazgo:** M-BE-21 · **Riesgo:** ítem 5 (entrega)
- **Superficie:** `clinichm-api/README.md`, `clinichm-ui/README.md`, `README.md`, `docs/README.md`, `.github/workflows/ci.yml`, `clinichm-api/Scripts/**`
- **Pasos:** los README ya se actualizaron el 2026-12-03; el residual es agregar un script que compare `Controllers/*.cs` con la tabla de endpoints y falle en CI si difieren. Repetir para el inventario de páginas del frontend.
- **RED:** el script falla al agregar un controlador sin documentarlo.
- **Verificación:** ejecutar el script en verde · CI.
- **Hecho cuando:** la documentación no puede quedar desactualizada sin que CI lo detecte.

### T3.2 — Nombres y mensajes consistentes

- **Spec:** S2 · **Hallazgo:** M-BE-22 · **Riesgo:** ninguno
- **Superficie:** `clinichm-api/conf/EncrytionSettings.cs`, `clinichm-api/Services/Implements/UsuarioServices.cs`, `clinichm-api/Controllers/**`
- **Pasos:** renombrar `EncrytionSettings` a `EncryptionSettings` y actualizar referencias; corregir `"Error al agregar un usario"` y mensajes equivalentes; unificar el registro de mensajes de usuario en español neutro.
- **RED:** `grep -rn "usario\|EncrytionSettings"` → 0.
- **Verificación:** `dotnet test clinichm-api.sln` · los `grep` del criterio de salida.
- **Hecho cuando:** no quedan typos en nombres ni en mensajes visibles.

### T3.3 — Superficie de infraestructura mínima

- **Spec:** S3 · **Hallazgo:** M-BE-23 · **Riesgo:** ítem 5 (entorno) e ítem 2 (seguridad)
- **Superficie:** `clinichm-api/docker-compose.yml`, `.devcontainer/docker-compose.yml`, `clinichm-api/README.md`
- **Pasos:** dejar de publicar `3306:3306`; usar secretos para las contraseñas; quitar `--sql-mode=""` y `mysql_native_password`; documentar el acceso por la red interna.
- **RED:** `docker compose config` no expone el puerto de base de datos.
- **Verificación:** `docker compose up` y comprobar conectividad interna y no externa.
- **Hecho cuando:** la base de datos no es alcanzable desde fuera de compose.

### T3.4 — Zona horaria sin estado global

- **Spec:** S4 · **Hallazgo:** M-BE-24 · **Riesgo:** ítem 1 (los timestamps persistidos dependen de la zona; el cambio debe ser observablemente neutro)
- **Superficie:** `clinichm-api/Program.cs`, `clinichm-api/Services/Implements/**`, `clinichm-api/DTOs/UsuarioAuditDTO.cs`
- **Pasos:** eliminar `TimeZoneInfo.ClearCachedData()`; usar `TimeProvider` inyectable o `DateTimeOffset` con la zona explícita; reemplazar `DateTime.Now` por `DateTime.UtcNow` en persistencia y comparaciones.
- **RED:** una prueba con `TimeProvider` fijo produce el mismo resultado que antes del cambio.
- **Verificación:** `dotnet test clinichm-api.sln` + comparación de valores persistidos antes/después.
- **Hecho cuando:** no se modifica estado global del proceso y los valores persistidos no cambian.

### T3.5 — Assets optimizados

- **Spec:** S5 · **Hallazgo:** M-FE-13 · **Riesgo:** ninguno
- **Superficie:** `clinichm-ui/src/assets/logo-chm.png`, `clinichm-ui/src/assets/**`, `clinichm-ui/public/**`
- **Pasos:** convertir el logo de 626 kB a WebP/AVIF por debajo de 100 kB; generar `srcset`; mover imágenes que no requieren import a `public/`.
- **RED:** la suma de assets del bundle baja y ninguna imagen supera el umbral acordado.
- **Verificación:** `npm run build` (tamaño) · revisión visual.
- **Hecho cuando:** el logo pesa menos de 100 kB y se ve correctamente en las pantallas que lo usan.

### T3.6 — Estados de carga, vacío y error

- **Spec:** S6 · **Hallazgo:** M-FE-14 · **Riesgo:** ninguno
- **Superficie:** `clinichm-ui/src/components/common/**`, `clinichm-ui/src/hooks/**`, `clinichm-ui/src/pages/**`
- **Pasos:** crear `LoadingState`, `EmptyState` y `ErrorState`; adoptar un hook `useAsync` común (o React Query si se decide) para `loading`/`error`/`retry`; migrar los módulos principales.
- **RED:** una prueba del hook común que verifica los tres estados.
- **Verificación:** `npm run test` · `npm run build`
- **Hecho cuando:** los módulos principales comparten los mismos componentes de estado.

---

## Log

- **L1** — 2026-12-03, petición del usuario, verbatim:

  > manejemos las mejoras con metodologia ODD.
  > Prepara todos los documentos necesarios para comenzar en relacion a los documentos de mejoras creadas dividiendo por etapas segun su severidad.
  > - Actualiza los readme existentes en clinichm-api/ y clinic-ui/ segun corresponda.
  > - Trabaja con ramas diferentes, segun corresponda.

- **L2** — 2026-12-03: T3.1 queda `parcial` porque los README se actualizaron en la misma sesión que
  creó este plan; el residual es la verificación automática en CI.
