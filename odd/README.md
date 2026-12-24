# ODD — Organic Driven Development en ClinicHM

Guía operativa para ejecutar las mejoras identificadas en
[`docs/mejoras.md`](../docs/mejoras.md) siguiendo el flujo ODD: autorizar, explorar, resolver
incertidumbre, clasificar, registrar, implementar por tarea y cerrar con verificación.

Este documento no describe el sistema. Describe **cómo se trabaja sobre él**.

---

## 1. Fuentes de verdad

| Documento | Uso |
|---|---|
| [`docs/mejoras.md`](../docs/mejoras.md) | Inventario de los 38 hallazgos, con evidencia `archivo:línea`, impacto y propuesta |
| [`docs/arquitectura.md`](../docs/arquitectura.md) | Contexto, contenedores, decisiones AD-01…AD-12 y atributos de calidad |
| [`docs/adr/ADR-001-autenticacion-y-autorizacion.md`](../docs/adr/ADR-001-autenticacion-y-autorizacion.md) | Diseño aprobado de la Etapa 0: cookie, BCrypt, políticas, same-origin |
| [`docs/backend.md`](../docs/backend.md) · [`docs/frontend.md`](../docs/frontend.md) | Detalle verificado por componente |
| `odd/etapas.md` | Matriz de trazabilidad hallazgo → etapa → tarea |
| `odd/tasks/etapa-N-*.md` | Especificación ejecutable de cada etapa |

Regla: **`docs/` describe el sistema; `odd/` describe el trabajo**. Un cambio de alcance se
registra primero en `docs/mejoras.md` y luego se refleja en la etapa correspondiente.

---

## 2. Modelo de etapas por severidad

Las mejoras se agrupan por la severidad asignada en `docs/mejoras.md`, no por módulo ni por
facilidad.

| Etapa | Severidad | Rama | Objetivo | Documento |
|---|---|---|---|---|
| **0** | Crítico | `improve/etapa-0-critico` | Cerrar la superficie de seguridad y hacer el despliegue reproducible | [etapa-0-contencion-seguridad.md](./tasks/etapa-0-contencion-seguridad.md) |
| **1** | Alto | `improve/etapa-1-alto` | Estabilizar: defectos funcionales, línea base de pruebas y CI | [etapa-1-estabilizacion.md](./tasks/etapa-1-estabilizacion.md) |
| **2** | Medio | `improve/etapa-2-medio` | Rendimiento, contratos y mantenibilidad | [etapa-2-rendimiento-mantenibilidad.md](./tasks/etapa-2-rendimiento-mantenibilidad.md) |
| **3** | Bajo | `improve/etapa-3-bajo` | Pulido, documentación y endurecimiento continuo | [etapa-3-pulido.md](./tasks/etapa-3-pulido.md) |

### 2.1 Cierre por dependencia

Una división estrictamente por severidad produce un plan que **no se puede ejecutar**: un ítem
"Medio" puede ser condición para completar uno "Crítico". Estos ítems se mueven a la etapa que
los necesita y se registran aquí para que el desvío sea explícito, no silencioso.

| Ítem | Severidad original | Etapa | Motivo del arrastre |
|---|---|---|---|
| M-BE-05 | Alto | 0 | El JWT es la credencial que la Etapa 0 reemplaza; ADR-001 trata M-BE-01 y M-BE-05 como una sola decisión |
| M-BE-08 | Alto | 0 | La migración de hashes y el same-origin exigen migraciones versionadas y configuración por entorno (ADR-001, Fase 0 y 2) |
| M-FE-06 | Medio | 0 | `VITE_API_BASE_URL=/` es parte del despliegue same-origin |
| M-FE-08 | Medio | 0 | La política de contraseña debe migrar al servidor junto con el hashing |
| M-FE-09 | Medio | 0 | El almacenamiento del token desaparece con el nuevo modelo de sesión |
| M-FE-05 | Medio | 0 | El `TypeError` de `logout` se origina en los temporizadores de sesión que la Etapa 0 reescribe |
| M-BE-16 | Medio | 0 | El `ApiKeyFilter` que compara la key con salida temprana se elimina con la autorización |
| M-BE-15 | Medio | 1 | La inyección de `IExcelService` se resuelve en la misma tarea que reescribe la importación (M-BE-07) |
| M-BE-20 | Medio | 1 | Sin rutas portables no existe línea base verde que sostenga la Etapa 1 |
| M-FE-12 | Medio | 1 | Bloquea M-FE-02: dos copias de React impiden deduplicar el bundle |

Ningún ítem se elimina ni se rebaja de severidad: solo cambia de etapa, con motivo.

### 2.2 Dependencias entre etapas

```mermaid
flowchart LR
  E0["Etapa 0<br/>Crítico"] --> E1["Etapa 1<br/>Alto"]
  E1 --> E2["Etapa 2<br/>Medio"]
  E2 --> E3["Etapa 3<br/>Bajo"]
  E0 -.->|"cierra la superficie<br/>que el resto asume"| E2
```

La Etapa 0 es **bloqueante**: no tiene sentido optimizar el bundle (Etapa 1) ni paginar listados
(Etapa 2) sobre una API sin autorización. Las Etapas 2 y 3 admiten solapamiento parcial porque sus
superficies (backend de datos vs. frontend de UI) son disjuntas.

---

## 3. Estrategia de ramas

### 3.1 Ramas permanentes

| Rama | Rol |
|---|---|
| `main` | Historial de entregas |
| `develop` | Integración; destino de los PR de etapa |
| `Refactor` | Rama de trabajo actual; contiene la documentación verificada |

### 3.2 Ramas de trabajo

Una rama por etapa, creada desde la rama que contiene este plan:

```bash
git switch -c improve/etapa-0-critico
git switch -c improve/etapa-1-alto
git switch -c improve/etapa-2-medio
git switch -c improve/etapa-3-bajo
```

Reglas:

1. **Una etapa, una rama.** No se mezclan ítems de etapas distintas en la misma rama.
2. **Sub-ramas solo por paralelismo real.** Cuando una etapa contiene unidades independientes con
   superficies de edición disjuntas, se abren sub-ramas y se integran en la rama de etapa antes del
   PR: `improve/etapa-2-medio-be` y `improve/etapa-2-medio-fe`. Si las unidades tocan el mismo
   archivo, no se paralelizan.
3. **Nunca se commitea directo a `develop` ni a `main`.**
4. **El PR de etapa va a `develop`.** La rama de etapa puede contener varios slices de PR; los
   slices se encadenan cuando superan ~400 líneas autoradas.
5. **La rama nace de la rama que contiene `odd/`**, para que el trabajador tenga la especificación
   disponible en su checkout.

### 3.3 Nombres

| Tipo | Patrón | Ejemplo |
|---|---|---|
| Etapa | `improve/etapa-<n>-<tema>` | `improve/etapa-0-critico` |
| Sub-rama paralela | `improve/etapa-<n>-<tema>-<be\|fe>` | `improve/etapa-2-medio-be` |
| Corrección puntual | `fix/<hallazgo>` | `fix/m-be-06-null-notas` |

---

## 4. Commits y slices

- **Conventional Commits**, sin atribución de IA ni `Co-Authored-By`.
- Un commit = una unidad de comportamiento con su código, sus pruebas y su documentación juntos.
- Tamaño objetivo: **~400 líneas autoradas** (adiciones + eliminaciones, sin archivos generados).
  Es una heurística de revisión, no un tope: si la solución correcta lo excede, se explica y se
  continúa.
- Un ítem con riesgo alto (ver §7) recibe su **propio commit**, para que la revisión nativa pueda
  tomarlo aislado.
- El último commit del slice cierra la etapa y actualiza el estado en `odd/etapas.md`.

Ejemplo:

```
feat(auth): replace api key with cookie authentication

- Emit __Host-clinichm cookie on POST /api/auth/login
- Require authorization by default; [AllowAnonymous] on login, health, webhook
- Add capacity policies mapped to existing roles
```

---

## 5. Ciclo de una tarea

Cada tarea del documento de etapa se ejecuta con este ciclo. No se salta ningún paso.

1. **Autorizar.** Confirmar que la tarea está en la etapa activa y que el alcance no cambió.
2. **Explorar.** Leer el documento de etapa completo hasta `## Log` y el código que se va a tocar.
3. **Resolver incertidumbre.** Si hay una decisión de producto abierta, se pregunta una sola vez y
   se detiene el trabajo. Las incertidumbres técnicas se investigan dentro del alcance.
4. **Clasificar.** Tamaño (`pequeña` si se reanuda con la petición + `git diff`) y **Risk line**.
5. **Registrar.** Marcar la tarea `en curso` en el documento de etapa.
6. **Implementar.** Test-first cuando exista runner y resultado esperado determinista.
7. **Verificar.** Prueba focalizada + suite completa; revisión nativa cuando corresponda.
8. **Cerrar.** Commit, evidencia en el documento de etapa y actualización de `odd/etapas.md`.

Si la tarea falla o queda parcial, se registra `parcial` con el motivo. Un ítem no se marca hecho
sin prueba observada.

---

## 6. Política test-first por ámbito

| Ámbito | Runner | Política |
|---|---|---|
| Backend | `dotnet test clinichm-api.sln` | RED → GREEN → REFACTOR obligatorio para cambios de comportamiento. Una prueba RED por regla pedida; una prueba de no-regresión por cada comportamiento existente que comparta el código tocado |
| Frontend | `npm run test` (Vitest, se instala en T0.0) | Igual, una vez que exista el runner. Antes de T0.0 la excepción se documenta en la tarea |
| Documentación | — | Verificación estructural: enlaces, tablas y encabezados |

Prerrequisito de la Etapa 0: **T0.0 instala Vitest + React Testing Library + jsdom**. Sin runner no
se puede observar RED en los cuatro ítems de frontend de la etapa, y la decisión de seguridad más
importante del proyecto quedaría sin prueba.

### 6.1 Fallos conocidos de la línea base

Al iniciar cualquier etapa, la suite de backend tiene **5 pruebas en rojo** por causas ya
identificadas:

| Causa | Pruebas | Se corrige en |
|---|---|---|
| Ruta absoluta `C:\Clinichm-api\Mocks\Medicos_TestPlantilla.xlsx` | 2 | T1.3 |
| `NullReferenceException` real en `MovimientoCajaService.GetByIdAsync` | 3 | T1.1 |

No son fallos del entorno y no deben investigarse en la Etapa 0. Se declaran como
`## Fallos conocidos de la línea base` en cada documento de etapa.

---

## 7. Verificación y revisión

### 7.1 Risk line

Todo cambio cierra con `Riesgo: ítem N (<motivo>)` o `Riesgo: ninguno`, según la lista de alto
riesgo: (1) datos irreversibles, (2) seguridad, (3) contratos consumidos por otros, (4) concurrencia,
(5) entrega/entorno, (6) ninguna prueba detectaría la regresión.

Un `Riesgo: ítem N` dispara verificación independiente después de las comprobaciones propias del
cambio.

### 7.2 Verificación por cambio

| Nivel | Cuándo | Qué se ejecuta |
|---|---|---|
| Propia | Siempre | Prueba focalizada de la tarea + suite del ámbito, una vez cada una |
| Independiente | La Risk line nombra un ítem de alto riesgo | Un verificador distinto del autor, sobre el diff completo |
| Revisión nativa | Cambio de alto riesgo o pedido explícito | `gentle-ai review assess` y el ciclo que devuelva |

La verificación de una tarea no sustituye a la de otra. Una etapa no se cierra con tareas
`parcial`.

### 7.3 Prueba de aceptación de la etapa

Cada documento define su criterio de salida con comandos reproducibles. El criterio de la Etapa 0
incluye los 12 escenarios de ADR-001 §12, que requieren `WebApplicationFactory<Program>`; hoy
**ninguna** prueba usa esa infraestructura, por lo que su creación es parte de T0.8.

---

## 8. Definition of Done

### Tarea

- [ ] Comportamiento implementado y cubierto por prueba que falla sin el cambio
- [ ] Comportamiento existente que comparte el código: prueba de no-regresión
- [ ] `dotnet build` sin advertencias nuevas; `npm run lint` y `tsc -b` sin errores
- [ ] Documentación afectada actualizada (`docs/`, README del módulo, ayuda de CLI)
- [ ] Risk line registrada
- [ ] Commit convencional con la unidad completa
- [ ] Estado actualizado en el documento de etapa y en `odd/etapas.md`

### Etapa

- [ ] Todas las tareas en `hecha` o justificadas como `descartada` con motivo
- [ ] Criterio de salida verificado con los comandos del documento
- [ ] Sin regresiones en la suite completa (backend y frontend)
- [ ] README del módulo coherente con el estado real
- [ ] PR abierto a `develop` con el resumen de evidencia

---

## 9. Plantilla de documento de tarea

````markdown
# Etapa N — <título>

| Campo | Valor |
|---|---|
| Rama | `improve/etapa-N-<tema>` |
| Base | rama que contiene `odd/` |
| Severidad | <Crítico | Alto | Medio | Bajo> |
| Estado | `planificado` · `en curso` · `bloqueado` · `cerrado` |

## Objetivo
<una frase>

## Criterio de salida
- [ ] <comando reproducible y resultado esperado>

## Fallos conocidos de la línea base
<tabla o "ninguno">

## Specs
### S1 — <título>
<requisito verificable; citar textualmente comandos, mensajes y rutas>

## Tasks
- [ ] **T1.1** — <título> · Spec: S1 · Ruta: inline|delegada · Estado: `pendiente`

### T1.1 — <título>
- **Spec:** S1 · **Hallazgo:** M-XX-NN · **Riesgo:** ítem N
- **Superficie:** <rutas exactas>
- **Pasos:** <qué se hace>
- **RED:** <prueba que debe fallar antes>
- **Verificación:** <comandos>
- **Hecho cuando:** <condición observable>

## Log
- **L1** — <petición del usuario, verbatim>
````

---

## 10. Trazabilidad

La matriz completa —38 hallazgos con severidad, ámbito, etapa y tarea— está en
[`odd/etapas.md`](./etapas.md). El estado se actualiza allí, no en este documento.

---

## 11. Estado actual

| Elemento | Estado |
|---|---|
| Documentación del sistema (`docs/`) | Verificada sobre `Refactor` |
| Plan de mejoras (`docs/mejoras.md`) | 38 hallazgos priorizados |
| ADR de autenticación | `Propuesto` |
| Etapas ODD | `planificado` |
| Ramas de etapa | Creadas, sin trabajo |
| README de módulos | Actualizados a este plan |

El siguiente paso autorizado es **T0.1** (rotar secretos y sacarlos del repositorio) en
`improve/etapa-0-critico`.
