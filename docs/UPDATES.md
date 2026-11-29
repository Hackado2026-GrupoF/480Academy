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

**Relevo.** Vercel Hobby y Neon Free cubrieron el recorrido técnico probado con los planes gratuitos y `main` como rama de Production. TASK-02 debe integrar Neon Auth y el modelo de permisos del piloto. Para recuperar la sonda, redeplegar manualmente `0ca9e91` y comprobar la URL. El ensayo con PGlite conserva la vía de respaldo local. [Pruebas complementarias](#pruebas-complementarias-del-destino) · [Sonda en producción](https://hackado-480academy.vercel.app/) · [Guion de ensayo](TEST_PLAN.md#guion-de-ensayo-y-decisión-de-entrega)

`git diff --check` y `python3 scripts/check-bootstrap.py` pasaron tras actualizar este registro, el backlog y ADR-01.

### Pruebas complementarias del destino

El 29/11/2026, entre las 10:12:02 y las 10:12:08 CET, se hicieron 64 peticiones HTTPS a la sonda en Production (`main` en `0ca9e91`). Se enviaron ocho tandas de ocho peticiones, con 500 ms de pausa entre tandas. Se midió hasta terminar de recibir el cuerpo de cada respuesta. [Sonda en producción](https://hackado-480academy.vercel.app/)

| Ruta | Resultado | p50 | p95 | Bytes de cuerpo recibidos |
| --- | --- | --- | --- | --- |
| `/` | 32 de 32 con `200` | 147 ms | 864 ms | 72.640 |
| `/api` anónima | 32 de 32 con `401` y `Cache-Control: no-store` | 139 ms | 821 ms | 64 |

Observability de `hackado-480academy` mostró 114 invocaciones, 0 % de errores y CPU activa p75 de 20 ms para las 12 horas anteriores. La muestra del cliente mide la portada y el rechazo anónimo. Queda por medir el consumo de la API con sesión y acceso a PostgreSQL durante una carga representativa. [Métricas de Functions](https://vercel.com/catcrok-studio/hackado-480academy/observability/vercel-functions) · [Definiciones de Observability](https://vercel.com/docs/observability/insights)

**Respaldo local y V-10.** En Node 22.16.0 pasaron el build con `adapter-node`, `node --test tests/ensayo.test.mjs` en `spikes/spike-01` y `node --test tests/catalogo.test.mjs` en la raíz (10 casos). La prueba local recuperó la sesión, la concesión y el avance tras reiniciar y restauró una copia sintética. El usuario confirmó una pasada adicional de reproducción. Las ramas publicadas `dev` (`fff7fb7`) y `main` (`0ca9e91`) contenían el mismo código de la sonda y del módulo de catálogo. V-10 queda pendiente de un candidato P0 aprobado y del ensayo del recorrido en el dispositivo del público. [Criterio de V-10](TEST_PLAN.md#guion-de-ensayo-y-decisión-de-entrega)

### Recuperación y carga en Neon

El 29/11/2026 se usó el editor SQL de Neon en `480AcademyDB-pilot`, base `neondb` de la rama `main`, en AWS US East 1 (N. Virginia). El cómputo primario mostraba 0,25 CU. Las operaciones de escritura del ensayo se hicieron en tablas temporales del esquema de sesión.

| Comprobación ejecutada | Resultado |
| --- | --- |
| Restauración lógica de la muestra | Se exportaron en JSON los campos `id`, `rol`, `bienvenida`, `lectura` y `avance` de tres perfiles sintéticos de `spike01`. Se reconstruyeron perfiles y esquema de sesiones en tablas temporales y se importó con `jsonb_to_recordset`. Coincidieron el recuento y la huella del conjunto ordenado. El alumno revocado conservó 15 segundos y la tabla de sesiones se restauró vacía. PostgreSQL liberó las tablas de la copia al terminar |
| Historial recuperable | Backup & Restore mostró una ventana de seis horas. Time Travel recuperó a las 09:57 CET un alumno con lectura vigente y 15 segundos guardados. La consulta actual devolvió el mismo avance con el permiso revocado. La consulta histórica fue de solo lectura. [Time Travel](https://neon.com/docs/postgres/backup-restore/time-travel-assist) |
| Carga SQL acotada | A las 10:46:50 CET se ejecutaron 25 ciclos por sesión en cuatro transacciones, con hasta cuatro conexiones activas verificadas en `pg_stat_activity`. Cada ciclo concedió lectura, escribió 15 segundos, leyó el avance y revocó. Pasaron 100 ciclos y 400 operaciones de aplicación. El tiempo medido dentro de PostgreSQL por ciclo tuvo p50 de 0,036 a 0,037 ms y p95 de 0,099 a 0,149 ms entre sesiones. Las cuatro transacciones terminaron con `ROLLBACK`. La consulta posterior confirmó la huella original y la liberación de las tablas temporales |

El medidor del único proyecto mostró 0,05 CU-horas de cómputo, 0,03 GB de almacenamiento, 0,01 GB de historial y 0 GB de transferencia a la precisión del panel antes y después de la pasada. Neon indica un desfase de hasta una hora. El uso acumulado mostrado quedó por debajo de los 100 CU-horas mensuales y 1 GB de almacenamiento del plan Free. Queda por atribuir el incremento de la tanda cuando se consolide el medidor. [Cuotas de Neon Free](https://neon.com/blog/neon-free-plan-1-gb-per-project)

**Relevo del piloto.** Quedan por medir el consumo del flujo autenticado completo bajo la carga del piloto y por completar V-10 con el P0 integrado. La restauración ensayada cubre el esquema sintético de la sonda. [Guion de ensayo](TEST_PLAN.md#guion-de-ensayo-y-decisión-de-entrega)

`git diff --check` y `python3 scripts/check-bootstrap.py` pasaron tras registrar esta pasada.

## 29 de noviembre de 2026 · P0 · Candidato integrado

El código del recorrido P0 se integró en `dev` a partir de `4fcb155`. La base compartida es `8f30d3d`. TASK-02, TASK-03 y TASK-04 se prepararon en worktrees independientes y se integraron sin squash. El candidato de código integrado es `ac6c48e`. [Contratos P0](specs/p0.md) · [Arranque local](../README.md#ejecutar-el-piloto-en-el-portátil)

| Tarea y responsable | Commit | Resultado |
| --- | --- | --- |
| TASK-02 · Servidor | `a871ba8` | Identidad y sesión, alta con bienvenida atómica, migraciones y seed repetible, permisos por usuario, curso y recurso. El SDK de Neon Auth pasó con respuestas HTTP sintéticas |
| TASK-03 · Interfaz | `03396e7` | Acceso, registro, navegación contextual, cinco grupos, curso plano y temático, bienvenida y foro con referencias locales |
| TASK-04 · Reproductor | `773cdf1` | HTML5, atribución, reanudación y visto, pregunta voluntaria, preferencia y composición por orientación |
| TASK-05 · Sol | `7ae70ef` | Conexión de vistas, editor docente por asignación, publicación, orden canónico y modo por lista. Administración de roles, lectura y asignaciones con controles de servidor |
| TASK-06 · Sol | `dd6f26d` | Actividad y preguntas persistidas, arranque local del seed, ensayo HTTP y recuperación de copia |

| Verificación | Resultado observado |
| --- | --- |
| Build Node 22 con `adapter-node` y `node --test tests/*.test.mjs` | Build correcto. 28 pruebas de catálogo, interfaz, reproductor y servidor aprobadas |
| `node --test tests/integration/p0-http.test.mjs` | Pasaron los cinco subcasos y el agrupador del recorrido. Se verificaron alta y duplicado, bienvenida y foro, permisos por recurso, concesión y revocación, dos docentes, cambio de modo y orden, actividad persistida al reiniciar y restauración de 15 segundos desde una copia |
| Chrome de escritorio en loopback | Mis cursos refluye a 320 y 390 px. Escape cierra el aviso bloqueado y devuelve el foco a la tarjeta. Se reprodujeron los dos formatos, se saltó de 11,6 a 22,9 segundos en el clip horizontal y el visto manual persistió al recargar. En el clip vertical, ocultar y recuperar la pregunta conservó un solo vídeo de 343 × 563 px y el reloj siguió avanzando durante ambas acciones |
| Build local con `adapter-vercel` | Compiló y generó una función `nodejs22.x`. El manifiesto de Windows apunta a una entrada que no resuelve en el artefacto, igual que en SPIKE-01. La prueba de empaquetado queda para el build alojado |
| `git diff --check` y `python3 scripts/check-bootstrap.py` | Pasaron sobre el candidato con su documentación |

**Relevo de TASK-11.** Validar el adaptador en un build alojado, la sesión real de Neon Auth y las migraciones del esquema `academy` con una copia de ensayo. La pantalla completa del contenedor no se confirmó en la sesión automatizada de Chrome y queda por probar en el dispositivo del público, junto con el retorno desde pantalla completa nativa. Completar V-10 y el consumo del recorrido autenticado con la versión autorizada. El destino acordado es el dominio de Production del proyecto Vercel. [Guion](TEST_PLAN.md#guion-de-ensayo-y-decisión-de-entrega) · [URL del piloto](https://hackado-480academy.vercel.app/)

## 29 de noviembre de 2026 · P0 · Preview protegido

Se creó un Preview manual de `558eeaa` desde `dev` en Vercel Hobby, con Standard Protection. La configuración de compilación del proyecto pasó a la raíz del repositorio y a `npm run build`, con SvelteKit y Node 22. El build alojado quedó listo en 43 s y Chrome abrió el formulario de entrada. Una petición anónima recibió `302` hacia Vercel Authentication. El dominio público devolvió `200` con el ensayo audiovisual de SPIKE-01. [Despliegue en Vercel](https://vercel.com/catcrok-studio/hackado-480academy/GcniiEo7GfsRQBGt8NPKwxjQxJ8v) · [Dominio público](https://hackado-480academy.vercel.app/)

La integración de Neon Free creó `preview/dev` desde la rama principal en `480AcademyDB-pilot`. El editor SQL confirmó que `academy` no existía en `neondb` de esa rama. Se aplicaron en una transacción la migración `001-academy` y las inserciones del seed remoto, reproducidas previamente dos veces con PGlite. La verificación posterior al `COMMIT` devolvió una migración, cuatro perfiles sintéticos sin identidad vinculada, cuatro cursos, dos temas, cinco vídeos, dos preguntas, una publicación, cinco asignaciones y cinco permisos de lectura. Se confirmó la ausencia de tablas de autenticación local. [Rama de ensayo en Neon](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-young-glitter-bb4xh85c)

**Relevo de TASK-11.** El formulario respondió «El acceso aún no está configurado» con una entrada sintética de diagnóstico. El operador debe comprobar las referencias privadas de `DATABASE_URL` y `NEON_AUTH_BASE_URL` en Preview y configurar `NEON_AUTH_COOKIE_SECRET` si falta. Tras aplicar esa configuración al mismo SHA, quedan por verificar el alta y la sesión real en Neon Auth, el recorrido autenticado y V-10 en el dispositivo del público. [Configuración alojada](../README.md) · [Guion de ensayo](TEST_PLAN.md#guion-de-ensayo-y-decisión-de-entrega)

`git diff --check` y `python3 scripts/check-bootstrap.py` pasaron tras registrar el Preview.

El redespliegue del mismo SHA quedó listo y volvió a devolver `503` con «El acceso aún no está configurado». Neon mostró la gestión de usuarios de Better Auth activa en `preview/dev`. Con configuración sintética válida en local, la misma prueba llegó a la validación de contraseña y devolvió `400`. [Redespliegue de Preview](https://vercel.com/catcrok-studio/hackado-480academy/CQS3bpNpBnPL95Tx3udXW4eXwxER)

Se añadió un aviso en el servidor para identificar la configuración ausente o inválida al fallar una operación de sesión. El aviso usa referencias fijas y el formulario conserva el mensaje genérico. Pasaron el build con `adapter-node`, 29 pruebas unitarias, los cinco subcasos del recorrido HTTP, `git diff --check` y `python3 scripts/check-bootstrap.py`. Queda por ejecutar este diagnóstico en un nuevo Preview protegido con un SHA autorizado.

El Preview autorizado `98d1ce3` reprodujo el `503` y el aviso señaló únicamente `NEON_AUTH_COOKIE_SECRET ausente`. El operador debe añadir esa referencia sensible para Preview y aplicar la configuración en el siguiente despliegue aprobado. [Despliegue de diagnóstico en Vercel](https://vercel.com/catcrok-studio/hackado-480academy/EsPszgpnb1V4tTbPrNFRhLcBDpjF)

Se corrigió el campo de entrada alojado para aceptar correo y los alias `admin` y `docente`. El servidor envía el correo sintético correspondiente a Neon Auth, que verifica la contraseña privada. Pasaron 30 pruebas unitarias, el build con `adapter-node`, los cinco subcasos HTTP de P0 y la comprobación directa de ambos formularios sobre el build. También pasaron `git diff --check` y `python3 scripts/check-bootstrap.py`. Quedan la vinculación de las identidades de ensayo y la comprobación de ambas sesiones en Preview. [Contrato de sesión](specs/p0.md#sesión-y-autorización) · [Caso V-02](TEST_PLAN.md)

Tras guardar el operador la clave de sesión de Preview, Vercel compiló y sirvió el SHA autorizado `c11e492`. El formulario admitió ambos alias. Con una entrada corta para `admin` se mostró la validación de longitud y una entrada inválida para `docente` recibió el rechazo de autenticación. Desde fuera de Chrome, el Preview redirigió a Vercel Authentication con `302` y el dominio público devolvió `200` con la sonda de SPIKE-01. [Despliegue de acceso en Vercel](https://vercel.com/catcrok-studio/hackado-480academy/5gUMZpcDvC5TJQ83VdrMU8qrcihi)

En `preview/dev`, Neon muestra el dominio de ese Preview como autorizado y el registro e inicio de sesión por correo activos. El editor SQL confirmó los dos perfiles sintéticos con sus roles y sin un sujeto externo vinculado. Quedan por crear las identidades de prueba, enlazar sus sujetos en esa rama y comprobar una sesión de cada rol. [Rama de ensayo](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-young-glitter-bb4xh85c)

El operador completó tres altas de prueba en el Preview de `c11e492`. Neon Auth creó las tres identidades. Los formularios de Admin Demo y Carmen Demo mostraron «El correo ya está en uso» porque los perfiles de sus correos ya existían en el seed. La consulta en `preview/dev` confirmó una identidad del proveedor para cada una y los dos roles ya definidos, con la vinculación aún pendiente de autorización. [Contrato de sesión](specs/p0.md#sesión-y-autorización)

Alumno Preview abrió «Mis cursos» con una sesión real. El endpoint de sesión devolvió `student` con los campos `id`, `name` y `role`. El alumno abrió Bienvenida y leyó «Presentaciones» en el foro general. Al volver a la lista, Bienvenida aparecía como visitada. El aviso de Mecánica se cerró con Escape y devolvió el foco a la tarjeta. La ruta directa de Mecánica mostró el rechazo por falta de permiso. [Preview probado](https://hackado-480academy-km70brigq-catcrok-studio.vercel.app/)

Con autorización del operador se vincularon en una transacción de `preview/dev` las identidades de Admin Demo y Carmen Demo a `admin-demo` y `docente-demo`. PostgreSQL confirmó ambos vínculos. Admin Demo conserva el rol `admin` con asignación docente en Bienvenida y Carmen Demo conserva el rol `teacher` con asignaciones en Mecánica y Pintura. PGlite verificó previamente la repetición del vínculo y el rechazo de una asociación parcial o de un sujeto distinto. [Rama de ensayo](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-young-glitter-bb4xh85c)

El cierre de sesión de Alumno Preview devolvió al formulario. El intento de alta repetida mostró el mensaje genérico «Revisa los datos del alta» y la consulta posterior confirmó una sola identidad y un solo perfil de alumno para ese correo. Quedan por verificar ambas sesiones de rol con los alias. Vercel asigna al mismo build las dos direcciones usadas para mantener esas sesiones separadas. [Despliegue en Vercel](https://vercel.com/catcrok-studio/hackado-480academy/5gUMZpcDvC5TJQ83VdrMU8qrcihi)

Admin Demo y Carmen Demo iniciaron sesión en el Preview de `c11e492`. El endpoint de sesión devolvió `admin` y `teacher` respectivamente. Admin Demo abrió Administración y el editor de Bienvenida, con rechazo en el editor de Mecánica. Carmen Demo abrió el editor de Mecánica, con rechazo en Administración y en el editor de Bienvenida. Con autorización se concedió a Alumno Preview lectura de Mecánica. Una carga nueva conservó la concesión y otra confirmó su revocación al terminar la prueba. [Preview probado](https://hackado-480academy-km70brigq-catcrok-studio.vercel.app/)

En Chrome de escritorio, el clip horizontal de 960 × 540 se reprodujo y recuperó 8,36 s al recargar. El clip vertical de 721 × 1184 se reprodujo y mostró la pregunta. Ocultarla y recuperarla conservó un solo vídeo, las mismas dimensiones de caja y la posición de 5,11 s en pausa. Se mantienen pendientes la pantalla completa en el dispositivo del público y V-10. [Guion de ensayo](TEST_PLAN.md#guion-de-ensayo-y-decisión-de-entrega)

### Protección del rol administrativo

El selector de roles omite al administrador que ha iniciado sesión y el servidor rechaza el cambio de su propio rol. Al cambiar el rol de otro administrador, la transacción exige otro perfil administrativo con identidad vinculada. La migración `002-admin-protection` comprueba la misma condición si se edita el rol o se borra un perfil administrador en PostgreSQL. El acceso de cuenta de P0 mantiene la baja fuera de sus rutas. La comprobación alojada requiere aplicar las migraciones de la versión nueva a la rama de ensayo y desplegar el SHA que se autorice. [Contrato](specs/p0.md#sesión-y-autorización) · [Migración](../migrations/002-admin-protection.sql)

Pasaron el build con `adapter-node`, 31 pruebas unitarias, los cinco subcasos HTTP, `git diff --check` y `python3 scripts/check-bootstrap.py`. Las pruebas cubrieron una base con `001-academy`, la repetición de la migración, el rechazo del cambio de rol propio con y sin respaldo, dos intentos de degradación cruzados y el borrado del último administrador vinculado. La prueba HTTP verificó el selector y los resultados `403` para el cambio de rol propio y `404` para la ruta de baja.

Con autorización se aplicó `002-admin-protection` en `neondb` de `preview/dev` y se registró el `COMMIT`. Se verificaron los dos disparadores activos, un administrador vinculado y la ausencia de otro perfil administrativo vinculado que sirviera de respaldo. Una prueba que intentó reasignar el mismo rol obtuvo el rechazo `academy_keep_linked_admin` y terminó en `ROLLBACK`. [Rama de ensayo](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-young-glitter-bb4xh85c)

Vercel dejó listo el Preview autorizado de `89dccd5`. La URL nueva redirigió las peticiones anónimas a Vercel Authentication y el dominio público sirvió SPIKE-01 con `200`. En la URL de rama, Carmen Demo conservó la sesión de docente y la ruta `/admin` mostró el rechazo esperado. Queda entrar como Admin Demo en la URL del nuevo build para comprobar el selector alojado. [Despliegue de la protección](https://vercel.com/catcrok-studio/hackado-480academy/GjmAFYuHwJB2ETSMLLUx5zL2JMQL)

El operador inició sesión como Admin Demo en ese build y confirmó que el selector de Roles omite su cuenta. La comprobación de la página con la sesión real corroboró la omisión de `admin-demo` y la presencia de las otras cuatro cuentas de ensayo. Se completó la verificación del selector en Preview. [Panel comprobado](https://hackado-480academy-2tc90txh6-catcrok-studio.vercel.app/admin)

## 29 de noviembre de 2026 · P0 · Preparación de Production

Se publicó en `origin/main` el merge sin squash `c159b52`. Su árbol coincide con `dev` en `a778567` y los archivos de aplicación coinciden con el Preview probado de `89dccd5`. Pasaron el build de Node 22 con `adapter-node`, las 31 pruebas unitarias, los cinco subcasos HTTP de P0, `git diff --check` y `python3 scripts/check-bootstrap.py`. [Commit de promoción](https://github.com/Hackado2026-GrupoF/480Academy/commit/c159b5240fc70926fe20ef043a282a9fad4abd96)

Se aplicaron `001-academy`, `002-admin-protection` y el seed sintético en `neondb` de la rama principal de Neon. La consulta posterior confirmó las dos migraciones, los dos disparadores de protección activos, cuatro perfiles, cuatro cursos, cinco vídeos y cinco permisos de lectura. Los perfiles de administración y docencia siguen pendientes de vinculación a identidades de Production. [Rama de Production en Neon](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-proud-night-bbe2vo56)

El dominio público sigue sirviendo SPIKE-01. Para publicar P0 con acceso por correo, queda confirmar `NEON_AUTH_COOKIE_SECRET` en Production de Vercel y añadir el origen exacto `https://hackado-480academy.vercel.app` a Better Auth en la rama principal. Después del despliegue de `c159b52`, comprobar el formulario y una sesión real. Si hace falta recuperar el ensayo audiovisual, Vercel conserva el despliegue de `0ca9e91` para reasignar el dominio. Siguen pendientes la medición de consumo del recorrido autenticado y V-10 en el dispositivo del público. [Despliegue recuperable](https://vercel.com/catcrok-studio/hackado-480academy/5jY3T9NGkgWmrDfVqS1e7WufTfdx) · [Guion de ensayo](TEST_PLAN.md#guion-de-ensayo-y-decisión-de-entrega)

## 29 de noviembre de 2026 · P0 · Publicación en Production

El operador confirmó las tres referencias privadas de Production en Vercel y autorizó el origen exacto del piloto. Se comprobó que Better Auth lo muestra en la rama principal de Neon. Vercel desplegó `c159b52` desde `main`, dejó el build listo en 48 s y asignó el dominio público. El despliegue anterior de SPIKE-01, `0ca9e91`, sigue disponible para recuperación. [Despliegue de P0](https://vercel.com/catcrok-studio/hackado-480academy/CKS678LRoReF5uWEua1PUEZtqWGd) · [Despliegue anterior](https://vercel.com/catcrok-studio/hackado-480academy/5jY3T9NGkgWmrDfVqS1e7WufTfdx)

La ruta pública `/` redirigió con `307` a `/mis-cursos`, que respondió `303` hacia `/acceso`. El formulario respondió `200` y se mostró en Chrome. El endpoint de sesión devolvió `200` con `user: null` y `Cache-Control: private, no-store`. El intento con una identidad sintética inexistente devolvió `401` sin cookie. La URL generada del despliegue redirigió la petición anónima a Vercel Authentication con `302`. [Dominio del piloto](https://hackado-480academy.vercel.app/)

**Relevo de TASK-11.** Quedan la vinculación de las identidades sintéticas de administración y docencia en Production, el ensayo de sesiones reales en ese entorno, la medición del consumo del recorrido autenticado y V-10 en el dispositivo del público. Pasaron `git diff --check` y `python3 scripts/check-bootstrap.py` tras registrar el despliegue. [Guion de ensayo](TEST_PLAN.md#guion-de-ensayo-y-decisión-de-entrega)

El operador dio de alta las tres identidades sintéticas de administración, docencia y alumna en `main` de Neon. Las tres pruebas de acceso en Production devolvieron `401` con las credenciales de ensayo guardadas. Better Auth registró `INVALID_EMAIL_OR_PASSWORD` en esa rama. Queda recuperar el acceso de esas identidades, comprobar sus contraseñas en el dominio público y vincularlas a los perfiles del seed. [Rama de Production en Neon](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-proud-night-bbe2vo56)

### Recuperación del acceso en Production

Con autorización del operador se sustituyeron las tres identidades sintéticas de Neon Auth en `main`. PostgreSQL confirmó las nuevas altas y sus sesiones de ensayo. Una transacción vinculó `admin-demo`, `docente-demo` y `alumna-demo` a sus identidades verificadas. El archivo local de cuentas quedó actualizado con las credenciales probadas de Production. [Rama de Production en Neon](https://console.neon.tech/app/projects/proud-cell-07049114/branches/br-proud-night-bbe2vo56)

El formulario público redirigió a «Mis cursos» con `303` para los tres perfiles. El endpoint de sesión confirmó sus roles `admin`, `teacher` y `student`. Los tres abrieron el catálogo con `200`. Administración respondió `200` para el administrador y `403` para docencia y alumna. Cada sesión de prueba se cerró con `204` y el endpoint confirmó `user: null`. Quedan la medición del consumo del recorrido autenticado y V-10 en el dispositivo del público. [Acceso del piloto](https://hackado-480academy.vercel.app/acceso) · [Guion de ensayo](TEST_PLAN.md#guion-de-ensayo-y-decisión-de-entrega)

### Sincronización de las ramas del piloto

El candidato de `dev` en `d2b80ba` incorpora la evidencia de publicación y recuperación del acceso. La comparación con `main` en `c159b52` confirmó que las diferencias se limitan a `docs/BACKLOG.md` y `docs/UPDATES.md`. Las once ramas locales de tarea ya estaban integradas en `dev`. Pasaron `git diff --check` y `python3 scripts/check-bootstrap.py`. Si la nueva publicación presenta una incidencia, Vercel conserva `c159b52` como punto de recuperación del dominio. [Despliegue de referencia](https://vercel.com/catcrok-studio/hackado-480academy/CKS678LRoReF5uWEua1PUEZtqWGd)

## 29 de noviembre de 2026 · Retirada de ramas auxiliares

La convención de Git exige retirar en local las ramas auxiliares propias tras verificar su integración en `dev`. Pasaron `git diff --check` y `python3 scripts/check-bootstrap.py`. [Git y atribución](PROJECT_CONVENTIONS.md#git-y-atribución)
