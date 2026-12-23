# Documentación — ClinicHM

Documentación técnica del proyecto, verificada sobre la rama `Refactor` (commit `6a8d690`).

| Documento | Contenido |
|---|---|
| [arquitectura.md](./arquitectura.md) | Visión C4 (contexto y contenedores), stack, estilo arquitectónico de backend y frontend, contratos entre capas, modelo de dominio, integraciones, seguridad, despliegue y decisiones (AD-01…AD-12). |
| [adr/ADR-001-autenticacion-y-autorizacion.md](./adr/ADR-001-autenticacion-y-autorizacion.md) | Decisión formal de autenticación: cookie `HttpOnly`, BCrypt, políticas por capacidad, same-origin, migración y criterios de aceptación. |
| [backend.md](./backend.md) | Stack, arquitectura por capas, pipeline de middleware, modelo de datos, inventario de 140 endpoints, autenticación, configuración, tests y despliegue de `clinichm-api`. |
| [frontend.md](./frontend.md) | Stack, routing y RBAC, flujo de autenticación, capa de datos, formularios, build y rendimiento, despliegue de `clinichm-ui`. |
| [mejoras.md](./mejoras.md) | Puntos de mejora priorizados (Crítico → Bajo) con evidencia `archivo:línea`, impacto, propuesta y hoja de ruta por fases. |

## Plan de ejecución

Las mejoras se ejecutan con ODD, agrupadas por severidad en cuatro etapas:

| Etapa | Severidad | Documento |
|---|---|---|
| 0 | Crítico | [etapa-0-contencion-seguridad.md](../odd/tasks/etapa-0-contencion-seguridad.md) |
| 1 | Alto | [etapa-1-estabilizacion.md](../odd/tasks/etapa-1-estabilizacion.md) |
| 2 | Medio | [etapa-2-rendimiento-mantenibilidad.md](../odd/tasks/etapa-2-rendimiento-mantenibilidad.md) |
| 3 | Bajo | [etapa-3-pulido.md](../odd/tasks/etapa-3-pulido.md) |

- [odd/README.md](../odd/README.md) — metodología, estrategia de ramas, convenciones y Definition of Done.
- [odd/etapas.md](../odd/etapas.md) — matriz de trazabilidad de los 38 hallazgos a etapa y tarea.

## Estado de verificación

| Ámbito | Comando | Resultado |
|---|---|---|
| Backend · build | `dotnet build clinichm-api.sln` | Correcto — 0 advertencias, 0 errores |
| Backend · tests | `dotnet test clinichm-api.sln` | 428 total · 428 pasan |
| Frontend · tipos | `npm run typecheck` | Correcto |
| Frontend · lint | `npm run lint` | Correcto |
| Frontend · build | `npm run build` | Correcto - 101 chunks JS, ≈124 kB gzip iniciales |
| Frontend · tests | `npm run test` | 24 archivos / 210 pruebas (Vitest + jsdom + Testing Library) |
| Frontend · React | `npm ls react` | Una sola copia (19.1.0) |
| Inventario README | `Scripts/verify-readme-inventory.ps1` (backend y frontend) | 0 desviaciones — controladores, endpoints, servicios, repositorios, modelos, DTOs, páginas, componentes, hooks y pruebas |
| CI | `.github/workflows/ci.yml` | Backend (build + test + inventario del README) y frontend (lint + typecheck + test + build + inventario del README) en cada PR |

La auditoría de esta carpeta corresponde al commit `6a8d690`; el estado de ejecución y las
verificaciones de cada etapa viven en [`odd/`](../odd/README.md).

Para el detalle de cada fallo y su causa raíz, ver [mejoras.md](./mejoras.md).
