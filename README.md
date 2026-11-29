# 480Academy

Maqueta web para fomentar el aprovechamiento de los vídeos formativos y facilitar el seguimiento docente. Hackado 2026 · Cuatroochenta / Universitat Jaume I · Grupo F.

El bootstrap prepara el desarrollo de la demo del **lunes 30 de noviembre de 2026**. El punto de partida implementable es [TASK-01, catálogo unificado](docs/BACKLOG.md#p0--recorrido-principal). El estado de implementación y las comprobaciones realizadas se registran en [UPDATES.md](docs/UPDATES.md).

| Si buscas | Abre |
| --- | --- |
| Alcance, requisitos, prioridades de demo | [PRD](docs/PRD.md) |
| Identidad visual, pantallas y reproductor | [DESIGN.md](DESIGN.md) |
| Permisos, datos y despliegue propuesto | [Arquitectura](docs/ARCHITECTURE.md) |
| Tareas y guion de comprobación | [Backlog](docs/BACKLOG.md) · [Plan de pruebas](docs/TEST_PLAN.md) |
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

Comprobación local del bootstrap con Python 3.11 o posterior, sin servicios externos.

```sh
python3 scripts/check-bootstrap.py
```

Las fuentes del reto y las decisiones del equipo están en [docs/bitacora](docs/bitacora/). Licencia del repositorio y condiciones de los recursos audiovisuales en [LICENSE](LICENSE) y el [anexo de vídeos](docs/bitacora/480Academy-anexo-videos-demostrativos.md).

La familia Figtree se incluye con su [licencia SIL OFL 1.1](static/licencias/figtree.txt).
