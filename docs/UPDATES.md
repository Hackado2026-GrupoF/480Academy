# Actualizaciones y evidencia

## 28 de noviembre de 2026 · Bootstrap del piloto

**Estado** · Preparado para iniciar TASK-01 y las comprobaciones tempranas de alojamiento y medios. La aplicación, el ensayo en dispositivo y el despliegue figuran como trabajo pendiente. Los niveles P0/P1/P2 ordenan la entrega y su aceptación corresponde al Grupo F. [Backlog](BACKLOG.md) · [Plan de pruebas](TEST_PLAN.md).

**Base revisada.** Partimos del commit `35be74389e5296907e254644915a2bd6fa78e46a`. Se consultaron el enunciado, la memoria, las 52 historias, las convenciones, el anexo y la hoja de acuerdos de la bitácora. Se contrastaron los cinco documentos del proyecto con la bitácora versionada, en especial la revisión de permisos, catálogo y HTML5. Se tomó la bitácora del commit como referencia funcional reproducible. Los apuntes del evento se consultaron en la revisión `9e38b3641e25265275f3b80767ca039d7c0d3ff7`. [Base de GitHub](https://github.com/Hackado2026-GrupoF/480Academy/tree/35be74389e5296907e254644915a2bd6fa78e46a) · [Bitácora](bitacora/) · [Apuntes](https://hackado2026-grupof.github.io/apuntes-harness-engineering/).

**Metodología.** Se aplicó la revisión `6785b67decec54adb3a5f68fe64eeda45503b100` de SDD Bootstrap experimental. D11 se adapta al repositorio ya inicializado. D12 conserva atribución verificable. D13 preserva el commit de trabajo al integrarlo en `dev`. D14 pone la viabilidad del recorrido y del destino antes de la elección definitiva de proveedor. D15 vincula Stitch a un proyecto exacto con alternativa local. [Convenciones](PROJECT_CONVENTIONS.md) · [Método](https://github.com/s1vh/sdd-bootstrap-skill/tree/6785b67decec54adb3a5f68fe64eeda45503b100).

| Comprobación ejecutada | Resultado |
| --- | --- |
| ZIP de Stitch | 20 HTML y 3 Markdown. Rutas relativas, sin entradas con recorrido de directorio ni enlaces simbólicos y CRC correcto. El documento de convenciones del ZIP coincide byte por byte con el de la base de GitHub. SHA-256 en el [manifiesto](mcp/stitch.json) |
| Referencias visuales | Se recompilaron estilos del export con Tailwind 3 y se renderizaron 20 vistas con Chromium sin JavaScript del ZIP y con la red bloqueada. Figtree e iconos se cargaron localmente durante el render. Se reemplazaron seis imágenes externas por marcadores y se generalizaron datos de ejemplo. Se verificaron composición y decodificación de las 20 imágenes WebP |
| Harness inicial | `python3 scripts/check-bootstrap.py` verifica enlaces y anclas locales, cobertura de las 52 HU, formato e inventario WebP, fichero de exclusiones y contrato D15 estático. `git diff --check` verifica el cambio antes de integrarlo |
| SDD Bootstrap experimental | `python3 -m unittest discover -s tests -v` en el checkout de la skill, 18 pruebas de política/Git correctas. Son verificaciones de la metodología, independientes del producto |
| Dos fuentes de vídeo candidatas | C02-V03 y C03-V03 redirigieron a WebM y respondieron `206 video/webm` con 1024 bytes a `Range: bytes=0-1023`. Pendientes reproducción, búsqueda temporal y atribución en dispositivos de la demo. [C02-V03](https://commons.wikimedia.org/wiki/File:Differential_(mechanical_device).webm) · [C03-V03](https://commons.wikimedia.org/wiki/File:Painting_process.webm) |
| Stitch remoto | Evidencia comunicada de consultas mediante Codex. Descarga y aislamiento por recurso pendientes. El adaptador versionado está desactivado. No se ejecutó una sesión MCP desde el bootstrap. [Contrato](MCP.md) |

**Decisiones propuestas.** Lanzar `TASK-01` con funciones puras, reservar P0 para un recorrido vertical comprobable y ensayar primero Node con persistencia durable si se identifica un host adecuado. Aplicar respaldo determinista sin señales, proponer un umbral técnico para visto y llevar el ensayo de pantalla completa al dispositivo real. Las fuentes distinguen hipótesis y hechos, y se mantiene la aceptación humana de alcance, stack definitivo y release. [PRD](PRD.md) · [Arquitectura](ARCHITECTURE.md).

**Siguiente relevo.** Catálogo implementa [su contrato](specs/catalogo.md) y pruebas con fixtures. UI y reproductor preparan [sus componentes](../DESIGN.md). Quien gestione despliegue registra el resultado de SPIKE-01 y coordina la verificación de clips. Las tareas que requieran el tablero remoto consultan el [contrato D15](MCP.md).

Para cada relevo posterior registrar fecha, tarea, requisitos, rama/SHA, cambio realizado, controles y resultados, limitaciones y primera acción pendiente. Marcar revisión y aceptación humana cuando se produzcan.

## 28 de noviembre de 2026 · TASK-01 · Catálogo y orden

REQ-02/03 y prueba de dominio de V-03. Implementación de los cinco grupos de Mis cursos y del orden por lista en `feat/TASK-01-catalogo`, desde `dev` en `f7c9cc2`. [Módulo](../src/lib/domain/catalogo.mjs) · [Pruebas](../tests/catalogo.test.mjs).

| Consumidor | Interfaz y relevo |
| --- | --- |
| Servidor · TASK-02 | Resolver `mayEdit` y `hasReadGrant` por usuario y curso y pasar un registro por ID a `proyectarCatalogo(cursos)`, con historial autorizado y fechas en UTC. Adjuntar solo metadatos públicos de tarjeta al estado `blocked`. Comprobar permisos al acceder al recurso y registrar la visita tras autorizarlo |
| UI · TASK-03 | Renderizar la secuencia `{ id, group, access, action }` en el orden entregado. `open` dirige al recurso y `notice` muestra `AVISO_CURSO_BLOQUEADO`. Por lista, `ordenarLista(mode, unidades)` devuelve `id`, `position` canónica, `title`, `seen` y `visualPosition` desde 1. Mostrar `ordinal` antes del título cuando esté presente |
| Integración · TASK-05 | Usar `resumirTema(videos)` para calcular `seen` y `lastStartedAt` de cada tema. Volver a proyectar con permisos y progreso vigentes tras refrescar. Acordar el cálculo real de interés. El respaldo provisional se aplica cuando falta una puntuación finita en el tramo que se ordena por interés |

Los tipos de entrada y las salidas están detallados en el [contrato ESM](specs/catalogo.md#interfaz-esm). Quedan pendientes la autorización y persistencia en servidor y la comprobación de V-03 en UI integrada.

| Comprobación ejecutada | Resultado |
| --- | --- |
| `node --test tests/catalogo.test.mjs` | 10 pruebas correctas con datos sintéticos y entradas congeladas |
| `git diff --check` | Sin incidencias de espacios en el diff |
| `python3 scripts/check-bootstrap.py` | 131 enlaces locales, 52 historias trazadas, 20 referencias WebP y alcance D15 comprobados de forma estática |

## 29 de noviembre de 2026 · SPIKE-01 · Ensayo de alojamiento

REQ-01/04 y RNF-06/08. Sonda de sesión, concesión, progreso y media en `feat/SPIKE-01-despliegue`, desde `dev` en `04b2585`. El `main` local en `49ee1c0` contiene TASK-01. La sonda usa un esquema sintético propio y un token de operador por referencia. [Código y operación](../spikes/spike-01/README.md).

| Comprobación ejecutada | Resultado |
| --- | --- |
| Build con `adapter-node` | Correcto con Node 22.16.0, SvelteKit 2.70.4, adaptador 5.5.8 y cliente `pg` 8.23.1. El lockfile fija las dependencias del ensayo |
| `node --test tests/ensayo.test.mjs` en `spikes/spike-01` | Pasó la prueba HTTP con PostgreSQL local sobre PGlite 0.6.1. Se observaron seed repetible, alta con bienvenida, sesiones separadas, rechazo de concesión desde alumno, permiso y avance tras reinicio de web y base, revocación con historial conservado y restauración de una copia |
| Build con `adapter-vercel` | Compiló con adaptador 6.3.5 y runtime `nodejs22.x`. Ejecutar el handler empaquetado directamente contra PGlite confirmó alta, sesión y cookie `Secure`. El manifiesto `.vc-config.json` salió con una ruta de entrada inválida en Windows. La prueba remota usará el build alojado |
| Reproducción en Chrome de escritorio | C02-V03 (960×540, 45,79 s) y C03-V03 (721×1184, 21,84 s) reproducidos desde Wikimedia con búsqueda temporal en ambos controles y atribución en la sonda. Pendiente comprobar los dispositivos y la red del jurado |
| `node --test tests/catalogo.test.mjs` | Pasaron las 10 pruebas de TASK-01 |
| `git diff --check` y `python3 scripts/check-bootstrap.py` | Diff limpio y bootstrap verificado |

**Destino y coste.** El proyecto de GitHub figura como público y la cuenta de Vercel consultada muestra Hobby. El importador solo muestra el espacio personal, de modo que se requiere acceso de la integración Git al repositorio del Grupo F. El disco de Functions requiere PostgreSQL externo para persistir. El usuario autorizó Neon Free para el ensayo a 0 €. El plan público incluye 1 GB de almacenamiento y 100 CU-horas mensuales por proyecto. Al agotar cuota de cómputo o transferencia, Neon suspende el cómputo hasta renovar el periodo. Render Free con PostgreSQL Free sigue disponible como alternativa documental, con reposo web tras 15 minutos y caducidad de la base a los 30 días. [Integración de Vercel](https://vercel.com/docs/git) · [Runtime](https://vercel.com/docs/functions/runtimes) · [Neon Free](https://neon.com/pricing) · [Render Free](https://render.com/docs/free)

**Provisión verificada.** `480AcademyDB-pilot` está disponible en Neon Free y vinculada a `hackado-480academy` para Production y Preview. El formulario de conexión muestra creación de rama solo en Preview, almacenamiento sensible activado y prefijo vacío. El usuario eligió conservar Neon Auth para el piloto. TASK-02 deberá evaluar el vínculo entre la identidad, el alta con bienvenida y los permisos por curso. [Guía de conexión de Neon](https://neon.com/docs/guides/vercel-managed-integration#connecting-the-database-to-a-vercel-project)

**Publicación de la sonda.** Con autorización del usuario, se publicaron los merges sin squash `7f197c9` en `dev` y `0ca9e91` en `main`. El usuario autorizó a la app Vercel el acceso Git a `Hackado2026-GrupoF/480Academy`. Se conectó ese repositorio a `hackado-480academy` y se inició manualmente desde `0ca9e91` un despliegue de Production con presupuesto de 0 € en Vercel Hobby y Neon Free. Vercel lo mostró como `Ready`. El proyecto usa SvelteKit, Node 22, `spikes/spike-01`, instalación con `npm ci --include=dev --ignore-scripts` y build alojado con `SPIKE_ADAPTER=vercel npm run build`. [Commit desplegado](https://github.com/Hackado2026-GrupoF/480Academy/commit/0ca9e91cb494515215be3dce275584ad66905e76)

En `main` pasaron las 10 pruebas del catálogo, el build de Node, la prueba local de persistencia y restauración, `git diff --check` y el bootstrap. La URL de Production respondió `200` por HTTPS y `/api` respondió `401` con `Cache-Control: no-store` en la comprobación anónima. En esa URL se reprodujeron C02-V03 y C03-V03 con búsqueda temporal en Chrome de escritorio. [Sonda en producción](https://hackado-480academy.vercel.app/)

### Comprobación remota con Neon

La prueba se hizo por HTTPS en la URL pública de Production con un token temporal autorizado y registros sintéticos en el esquema `spike01`. Se usó el mismo SHA `0ca9e91` de `main` en cada despliegue. Vercel mostró ambos builds del ensayo como `Ready` y asignó el dominio público al segundo antes de repetir la lectura. [Despliegue inicial del ensayo](https://vercel.com/catcrok-studio/hackado-480academy/GBaDXKUMq4RneU8idHyNuodQPmSW) · [Redespliegue de comprobación](https://vercel.com/catcrok-studio/hackado-480academy/CSX2jKRMsBRT5juJywah3ofxwwWn)

| Comprobación ejecutada | Resultado |
| --- | --- |
| Preparación y alta | La inicialización fue repetible incluso después de guardar el avance. El alta devolvió `201` y el duplicado `409`. El alumno nuevo recibió bienvenida y la API omitió su avance inicial |
| Sesión y permisos | Sesiones de alumno y administración con cookies `Secure`, `HttpOnly`, `SameSite=Strict` y una hora de duración. La API respondió `401` sin sesión y `403` ante una concesión solicitada por el alumno o un intento de escribir sin lectura |
| Escritura y persistencia | Administración concedió lectura y el alumno guardó 15 segundos. Tras redesplegar, la sesión de alumno anterior y una sesión nueva recuperaron el permiso y los 15 segundos |
| Revocación | La sesión de administración anterior revocó la lectura. La API ocultó el avance y rechazó otra escritura con `403`. Volver a conceder restauró la lectura de los 15 segundos guardados. El alumno sintético quedó con la lectura revocada |
| Cierre | Con confirmación del usuario se retiró `SPIKE_ACCESS_TOKEN` de Production, se redesplegó el mismo SHA y se borró el archivo temporal local. La portada devolvió `200` y `/api` devolvió `401` al token retirado y a la petición anónima. Las URL individuales de los dos builds de ensayo redirigieron a la autenticación de Vercel con Standard Protection activa. [Despliegue de cierre](https://vercel.com/catcrok-studio/hackado-480academy/5jY3T9NGkgWmrDfVqS1e7WufTfdx) |

Desde el cliente de ensayo, la primera preparación tardó 2.361 ms y la siguiente 262 ms. Las lecturas con la misma sesión antes y después del redespliegue tardaron 141 ms y 629 ms. Son mediciones de una ejecución secuencial.

**Relevo.** Vercel Hobby y Neon Free cubrieron el recorrido técnico probado con los planes gratuitos y `main` como rama de Production. TASK-02 debe integrar Neon Auth y el modelo de permisos del piloto. Quedan pendientes una restauración lógica en una copia de Neon, la medición de consumo y conexiones bajo carga, la comprobación de retención en destino y V-10 en la versión del jurado. Para recuperar la sonda, redeplegar manualmente `0ca9e91` y comprobar la URL. El ensayo con PGlite conserva la vía de respaldo local. [Sonda en producción](https://hackado-480academy.vercel.app/) · [Guion de ensayo](TEST_PLAN.md#guion-de-ensayo-y-decisión-de-entrega)

`git diff --check` y `python3 scripts/check-bootstrap.py` pasaron tras actualizar este registro, el backlog y ADR-01.
