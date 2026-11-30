# 480Academy

Maqueta web para fomentar el aprovechamiento de los vídeos formativos y facilitar el seguimiento docente. Hackado 2026 · Cuatroochenta / Universitat Jaume I · Grupo F.

El bootstrap prepara el desarrollo de la demo del **lunes 30 de noviembre de 2026**. El punto de partida implementable es [TASK-01, catálogo unificado](docs/BACKLOG.md#p0--recorrido-principal). El estado de implementación y las comprobaciones realizadas se registran en [UPDATES.md](docs/UPDATES.md).

| Si buscas | Abre |
| --- | --- |
| Alcance, requisitos, prioridades de demo | [PRD](docs/PRD.md) |
| Identidad visual, pantallas y reproductor | [DESIGN.md](DESIGN.md) |
| Permisos, datos y despliegue propuesto | [Arquitectura](docs/ARCHITECTURE.md) |
| Tareas y guion de comprobación | [Backlog](docs/BACKLOG.md) · [Plan de pruebas](docs/TEST_PLAN.md) |
| Evaluación, métricas, cuentas e integraciones P2 | [Contrato P2](docs/specs/p2.md) |
| Colaboración humana y con agentes | [CONTRIBUTING.md](CONTRIBUTING.md) · [AGENTS.md](AGENTS.md) |

## Ejecutar el piloto en el portátil

Con Node 22.16 o posterior de la serie 22, desde la raíz del repositorio.

```sh
npm ci --ignore-scripts --include=dev
npm run build
npm run demo:local
```

Abre [el acceso local](http://127.0.0.1:4173/acceso). El ensayo vincula la web y PostgreSQL a loopback, crea las cuentas sintéticas y conserva los datos de la demo en `.data/academia-demo/`. El selector de cuentas permite alternar entre alumno, docente y administrador; el formulario de alta permite recorrer el registro de un perfil sintético nuevo. Usa otra ventana o perfil para mantener sesiones distintas. Pulsa Ctrl+C en la terminal para liberar ambos servicios.

`npm test` ejecuta las pruebas focalizadas. Después del build, `npm run test:app` prueba el recorrido HTTP con una base de prueba propia y restaura su copia. Para la verificación manual en navegador y dispositivos se aplica el [guion P0](docs/TEST_PLAN.md#guion-de-ensayo-y-decisión-de-entrega).

La publicación alojada documentada usa el proyecto de Vercel y Neon Free. El operador configura `DATABASE_URL`, `NEON_AUTH_BASE_URL` y `NEON_AUTH_COOKIE_SECRET` como referencias privadas por entorno. En el destino aprobado, `node scripts/academia-db.mjs migrate` aplica las migraciones y `node scripts/academia-db.mjs seed` prepara los datos sintéticos. `ACADEMY_DEMO_SUBJECTS` vincula los identificadores de cuenta del [seed](src/lib/fixtures/p0.mjs) con identidades sintéticas de Neon Auth creadas por el operador.

En el acceso alojado puedes escribir el correo o usar `admin` y `docente` para las dos cuentas de ensayo vinculadas. En ambos casos se introduce la contraseña privada de la identidad de Neon Auth. El alcance y el SHA de la publicación se validan antes de usar la [URL del piloto](https://hackado-480academy.vercel.app/).

## Operar los datos de P2

El build manual de Vercel aplica las migraciones de la rama Neon vinculada a su entorno antes de compilar. Verifica el destino en Preview antes de promover a Producción. En Administración, crea alumnos sintéticos, selecciona el lote y concede lectura del curso de demostración. Abre **Generar métricas sintéticas** desde el menú de Administración o desde Métricas. Pulsa **Previsualizar reinicio** para consultar su alcance. Escribe `REINICIAR` y pulsa **Aplicar reinicio** para generar el nuevo historial. Para demostrar el modelo hacen falta casos suficientes de las dos clases. Usa un curso con evaluación final y comprueba el estado del modelo tras recalibrar. [Contrato P2](docs/specs/p2.md)

Los mismos flujos están disponibles desde la raíz del repositorio. Para un destino alojado, usa los valores `preview` o `production` y una conexión privada al entorno correspondiente. El script de lotes comprueba `ACADEMY_PILOT_TARGET`. El script de métricas comprueba `ACADEMY_METRICS_TARGET` y `ACADEMY_METRICS_HOST`.

```sh
node scripts/generar-alumnos-sinteticos.mjs --count 72 --target local
node scripts/generar-alumnos-sinteticos.mjs --count 72 --target local --apply
node scripts/generar-metricas-sinteticas.mjs --destino local --semilla piloto-p2
node scripts/generar-metricas-sinteticas.mjs --destino local --semilla piloto-p2 --confirmar HUELLA --operacion ID
```

El CSV de alumnos sale por la salida estándar o por la ruta elegida con `--csv`. Usa el identificador devuelto con `--batch` para repetir el mismo lote. La confirmación del reinicio toma `expected` como huella y `requestId` como operación. **El reinicio sustituye todas las métricas del entorno.** Ensaya primero en Preview. El despliegue conserva el control explícito de ese paso.

| Integración alojada | Configuración privada por entorno |
| --- | --- |
| Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `ACADEMY_GOOGLE_ORIGINS` para los dominios aprobados y el callback `/acceso/google/retorno` |
| Proveedores de IA | `P2_AI_PROVIDERS` contiene la lista aprobada de `id`, `endpoint`, `secretRef` y `models`. Cada referencia tiene formato `P2_AI_*_KEY`. Asigna desde Administración un modelo por curso y función |
| Vídeos del docente | `ACADEMY_VIDEO_ORIGINS` contiene, separados por comas, los orígenes HTTPS desde los que el docente asignado puede añadir vídeos. Sin valor se admiten `https://upload.wikimedia.org` y `https://commons.wikimedia.org` |
| Programación | `CRON_SECRET` protege el procesador de Producción. La acción docente de ensayo procesa los pendientes con las mismas reglas |
| Copia de baja | `P2_BACKUP_ENCRYPTION_KEY`, `P2_BACKUP_NAMESPACE`, `P2_BACKUP_ORIGIN`, `P2_BACKUP_MAIL_ENDPOINT`, `P2_BACKUP_MAIL_KEY` y `P2_BACKUP_MAIL_FROM`. Conserva la clave del entorno para restaurar el mismo archivo descargado |
| Baja de identidades Neon | `P2_NEON_PROJECT_ID`, `P2_NEON_BRANCH_ID` y `P2_NEON_MANAGEMENT_TOKEN` con alcance al destino aprobado |

La aceptación alojada requiere pruebas reales de las integraciones configuradas en Preview. Los detalles de las verificaciones y el SHA publicado quedan en [UPDATES.md](docs/UPDATES.md).

Comprobación local del bootstrap con Python 3.11 o posterior, sin servicios externos.

```sh
python3 scripts/check-bootstrap.py
```

Las fuentes del reto y las decisiones del equipo están en [docs/bitacora](docs/bitacora/). Licencia del repositorio y condiciones de los recursos audiovisuales en [LICENSE](LICENSE) y el [anexo de vídeos](docs/bitacora/480Academy-anexo-videos-demostrativos.md).

La familia Figtree se incluye con su [licencia SIL OFL 1.1](static/licencias/figtree.txt).
