# Etapas ODD — Matriz de trazabilidad

Mapeo completo de los 38 hallazgos de [`docs/mejoras.md`](../docs/mejoras.md) a las cuatro etapas
por severidad definidas en [`odd/README.md`](./README.md).

> **Cobertura: 38 / 38 hallazgos asignados.** Ninguno queda sin etapa ni tarea.
> Última actualización: 2026-12-24.

---

## 1. Resumen

| Etapa | Severidad | Ítems | Tareas | Rama | Criterio de salida |
|---|---|---:|---:|---|---|
| 0 | Crítico | 11 | 9 | `improve/etapa-0-critico` | 12 escenarios de ADR-001 §12 en verde; sin secretos rastreados; sin `consultarpass`; sin API Key en el bundle |
| 1 | Alto | 10 | 7 | `improve/etapa-1-alto` | Suite de backend verde (365/365); CI ejecutando build + test + lint + typecheck |
| 2 | Medio | 11 | 10 | `improve/etapa-2-medio` | Listados paginados; errores sin detalle interno; cliente HTTP tipado; componentes descompuestos |
| 3 | Bajo | 6 | 6 | `improve/etapa-3-bajo` | READMEs coherentes y verificados en CI; assets optimizados; estados de UI homogéneos |
| — | **Total** | **38** | **32** | — | — |

La Etapa 0 absorbe 6 ítems de severidad menor por dependencia técnica (ver
[§2.1 de `odd/README.md`](./README.md#21-cierre-por-dependencia)).

---

## 2. Matriz de trazabilidad

Leyenda de estado: `pendiente` · `en curso` · `hecha` · `parcial` · `bloqueada` · `descartada`.

| ID | Severidad | Ámbito | Tema | Etapa | Tarea | Estado |
|---|---|---|---|---|---|---|
| M-SEC-04 | Crítico | Ambos | Secretos versionados | 0 | T0.1 | `hecho` |
| M-BE-02 | Crítico | Backend | Endpoint que expone contraseñas | 0 | T0.5 | `hecho` |
| M-BE-03 | Crítico | Backend | Contraseñas con cifrado reversible | 0 | T0.4 | `hecho` (AES y migrador retirados) |
| M-BE-01 | Crítico | Ambos | Autorización real inexistente | 0 | T0.6 | `hecho` |
| M-BE-05 | Alto → 0 | Ambos | JWT emitido pero no usado | 0 | T0.6 | `hecho` |
| M-BE-08 | Alto → 0 | Backend | Despliegue no reproducible | 0 | T0.2 | `hecho` |
| M-FE-06 | Medio → 0 | Frontend | `apiBaseUrl` por defecto inválido | 0 | T0.3 | `hecho` |
| M-FE-08 | Medio → 0 | Frontend | Política de contraseña inconsistente | 0 | T0.4 | `hecho` |
| M-FE-09 | Medio → 0 | Frontend | Token en `localStorage` sin refresh | 0 | T0.7 | `hecho` |
| M-FE-05 | Medio → 0 | Frontend | `logout` con `TypeError` al expirar | 0 | T0.7 | `hecho` |
| M-BE-06 | Alto | Backend | `NullReferenceException` + sync-over-async | 1 | T1.1 | `hecho` |
| M-BE-07 | Alto | Backend | Import por reflexión sin controles | 1 | T1.2 | `hecho` |
| M-BE-09 | Alto | Backend | Proyecto de tests dentro del API | 1 | T1.3 | `hecho` |
| M-BE-20 | Medio → 1 | Backend | Tests no portables | 1 | T1.3 | `hecho` |
| M-FE-01 | Alto | Frontend | Sin pruebas automatizadas ni CI | 1 | T1.4 | `hecho` (CI en verde; protección de rama no aplicable en GitHub Free) |
| M-FE-02 | Alto | Frontend | Bundle único de 3,16 MB | 1 | T1.6 | `hecho` |
| M-FE-12 | Medio → 1 | Frontend | Material Tailwind vs React 19 | 1 | T1.6 | `hecho` |
| M-FE-03 | Alto | Frontend | Errores invisibles | 1 | T1.5 | `hecho` |
| M-FE-04 | Alto | Frontend | N+1 en auditorías | 1 | T1.7 | `hecho` |
| M-BE-10 | Medio | Backend | Listados sin paginación | 2 | T2.1 | `hecho` |
| M-BE-11 | Medio | Backend | Sin unidad de trabajo | 2 | T2.2 | `hecho` |
| M-BE-12 | Medio | Backend | Fuga de detalles en 500 | 2 | T2.3 | `hecho` |
| M-BE-13 | Medio | Backend | Login sin rate limiting | 2 | T2.4 | `hecho` (cerrado en T0.8) |
| M-BE-14 | Medio | Backend | CORS abierto | 2 | T2.5 | `hecho` |
| M-BE-15 | Medio → 1 | Backend | Instanciación directa de servicios | 1 | T1.2 | `hecho` |
| M-BE-16 | Medio → 0 | Backend | Comparación de API Key no constante | 0 | T0.6 | `hecho` |
| M-BE-17 | Medio | Backend | Health check doblemente serializado | 2 | T2.6 | `hecho` |
| M-BE-18 | Medio | Backend | Swagger sin esquema de sesión | 2 | T2.6 | `hecho` |
| M-BE-19 | Medio | Backend | Configuración frágil | 2 | T2.7 | `hecho` |
| M-FE-07 | Medio | Frontend | Duplicación del patrón `fetch` | 2 | T2.8 | `hecho` |
| M-FE-10 | Medio | Frontend | Librerías duplicadas | 2 | T2.9 | `hecho` |
| M-FE-11 | Medio | Frontend | Componentes monolíticos | 2 | T2.10 | `hecho` |
| M-BE-21 | Bajo | Backend | READMEs desactualizados | 3 | T3.1 | `hecho` (scripts de inventario en CI) |
| M-BE-22 | Bajo | Backend | Mensajes y typos inconsistentes | 3 | T3.2 | `hecho` |
| M-BE-23 | Bajo | Backend | Puertos y MySQL expuestos | 3 | T3.3 | `hecho` (T3.3) |
| M-BE-24 | Bajo | Backend | `ClearCachedData()` global | 3 | T3.4 | `hecho` (T3.4) |
| M-FE-13 | Bajo | Frontend | Assets sin optimizar | 3 | T3.5 | `hecho` (T3.5) |
| M-FE-14 | Bajo | Frontend | Estados de carga/vacío heterogéneos | 3 | T3.6 | `hecho` (T3.6) |

> **Tareas sin fila propia.** `T0.0` (andamiaje de pruebas de frontend) y `T0.8` (suite de
> aceptación de ADR-001 §12) son tareas de habilitación y cierre de la Etapa 0: no corresponden a un
> hallazgo independiente. `T0.0` adelanta parte de M-FE-01, cuyo cierre formal es `T1.4`; `T0.8` no
> cierra ningún hallazgo, verifica el criterio de salida de la etapa.

---

## 3. Dependencias

### 3.1 Dentro de la Etapa 0

```mermaid
flowchart LR
  T01["T0.1<br/>secretos"] --> T02["T0.2<br/>migraciones + config"]
  T02 --> T04["T0.4<br/>BCrypt + política"]
  T03["T0.3<br/>same-origin"] --> T06["T0.6<br/>cookie + políticas"]
  T04 --> T05["T0.5<br/>eliminar consultarpass"]
  T06 --> T05
  T06 --> T07["T0.7<br/>sesión frontend"]
  T00["T0.0<br/>runner de frontend"] --> T07
  T06 --> T08["T0.8<br/>aceptación ADR-001"]
  T07 --> T08
```

- `T0.2` es condición de `T0.4`: sin migraciones versionadas no hay forma segura de migrar los
  hashes.
- `T0.3` es condición de `T0.6` y `T0.7`: una cookie `Secure` y `SameSite=Strict` no viaja si la UI
  y el API están en orígenes distintos.
- `T0.5` necesita el endpoint de cambio de contraseña que introduce `T0.6`.
- `T0.8` cierra la etapa y no puede empezar antes de `T0.6` y `T0.7`.

### 3.2 Dentro de la Etapa 1

- `T1.3` (proyecto de tests separado + rutas portables) debe completarse para declarar la línea base
  verde.
- `T1.6` internamente: primero deduplicar React (`M-FE-12`), después code-splitting (`M-FE-02`).
- `T1.1` y `T1.2` son independientes entre sí y de `T1.4`…`T1.7`.

### 3.3 Etapa 2

- `T2.1` (paginación) cambia el contrato de listados: es el único ítem de la etapa con riesgo de
  contrato y debe coordinarse con el frontend que consume esos endpoints.
- `T2.2` (unidad de trabajo) conviene antes de `T2.1` si la paginación toca flujos compuestos; si no,
  es independiente.
- `T2.8` (cliente HTTP tipado) es condición de `T2.9` y `T2.10`: centralizar errores primero evita
  repetir el trabajo en 28 servicios.

### 3.4 Camino crítico

`T0.1 → T0.2 → T0.4 → T0.6 → T0.7 → T0.8 → T1.3 → T1.4 → T2.1 → T2.8 → T2.10`

Es la secuencia que determina la fecha de cierre del programa. Cualquier otra tarea puede ejecutarse
en paralelo si respeta las superficies de edición.

---

## 4. Protocolo de actualización

1. Al **iniciar** una tarea: estado `en curso` en la fila de esta matriz y en el documento de etapa.
2. Al **cerrar**: estado `hecha`, commit asociado y evidencia de verificación en el documento de
   etapa.
3. Si una tarea se **bloquea**: estado `bloqueada` con el motivo y la decisión humana pendiente.
4. Si un hallazgo **cambia de alcance**: se actualiza `docs/mejoras.md` primero, luego esta matriz y
   el documento de etapa. Los tres deben decir lo mismo.
5. La matriz no se edita para reflejar intenciones: solo estados observados.

---

## 5. Criterios transversales

| Criterio | Aplica a |
|---|---|
| Sin regresiones en `dotnet test` y `npm run test` | Todas las tareas |
| `dotnet build` sin advertencias nuevas | Backend |
| `npx tsc -b` y `npm run lint` sin errores | Frontend |
| Risk line registrada | Todas las tareas |
| README del módulo coherente | Tareas que cambian comandos, opciones o endpoints |
| Sin secretos en archivos rastreados | Etapa 0 y posteriores |

---

## 6. Historial

| Fecha | Cambio |
|---|---|
| 2026-12-03 | Creación de la matriz a partir de `docs/mejoras.md`; READMEs de módulo actualizados; ramas de etapa creadas |
| 2026-12-14 | Sincronización con el estado observado: Etapa 0 `cerrada` (T0.5, T0.6 y T0.7 pasan a `hecho`), Etapa 1 `hecho` salvo T1.4 `parcial`, y M-BE-13 pasa a `hecho` porque lo cerró la suite de aceptación de T0.8 |
| 2026-12-18 | Etapa 2 cerrada: T2.1–T2.10 `hecho`; M-FE-07, M-FE-10 y M-FE-11 `hecho` |
| 2026-12-24 | Etapa 3 cerrada en `improve/etapa-3-bajo`: T3.1–T3.6 `hecho`; M-BE-21…M-BE-24 y M-FE-13/M-FE-14 `hecho` |
| 2026-12-24 | Cierre de residuales en `improve/cierre-mbe03-mfe01`: M-BE-03 `hecho` (AES, migrador y claves retirados; sin instancia productiva con filas heredadas) y M-FE-01 `hecho` (protección de rama no aplicable en GitHub Free); T0.4 y T1.4 cerradas |
