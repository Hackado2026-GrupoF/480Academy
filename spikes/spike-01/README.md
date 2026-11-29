# SPIKE-01 · Ensayo de alojamiento

Sonda de sesión, persistencia y reproducción con SvelteKit, Node 22 y PostgreSQL. Trabaja en el esquema `spike01` de una base dedicada y utiliza perfiles sintéticos. El operador puede abrir sesiones para esos perfiles con un token exclusivo del ensayo. El registro, las contraseñas y los permisos del piloto se desarrollan en TASK-02. [ADR-01](../../docs/ARCHITECTURE.md#adr-01--runtime-y-persistencia-para-el-lunes)

## Comprobación local

Desde `spikes/spike-01`, con Node 22.16 o posterior de la serie 22:

```sh
npm ci --ignore-scripts
npm run build
npm test
```

La prueba inicia la web compilada y PGlite en loopback, abre dos sesiones, comprueba permisos y reinicia ambos servicios. Después restaura una copia del estado sintético. PGlite se instala como dependencia de desarrollo para el ensayo reproducible.

Para comprobar los clips manualmente, ejecuta `npm start` y abre `http://localhost:3000`. La página carga el vídeo directamente desde Wikimedia al reproducir. Comprueba primer fotograma, salto temporal y ambos formatos en los dispositivos de la demo. [Plan de reproducción](../../docs/TEST_PLAN.md#matriz-de-reproducción)

Para comprobar la compilación de Vercel en PowerShell, asigna `$env:SPIKE_ADAPTER = 'vercel'` y ejecuta `npm run build`. El resultado se escribe en `.vercel/output`. El adaptador 6.3.5 generó en Windows una ruta de entrada inválida en `.vc-config.json`. Usar el build alojado de Vercel para el ensayo remoto. Para volver al build de Node, elimina la variable de la sesión y vuelve a compilar.

## Ensayo en un destino autorizado

- **Vercel Hobby.** Usar un proyecto exclusivo para el ensayo, con Root Directory `spikes/spike-01`, Node 22 y Neon Free dedicado en una región próxima. Usar la conexión agrupada del proveedor cuando esté disponible. La integración nativa de Neon puede suministrar `DATABASE_URL` al proyecto como variable privada. Suministrar `SPIKE_ADAPTER=vercel` durante el build. `vercel.json` desactiva los despliegues automáticos por Git. Para importar un SHA del repo de Grupo F, el administrador de GitHub autoriza la integración de Vercel solo para `Hackado2026-GrupoF/480Academy`. [Configuración Git](https://vercel.com/docs/project-configuration/git-configuration) · [Neon para Vercel](https://vercel.com/marketplace/neon/neon)
- **Render.** Usar Web Service Free y PostgreSQL Free dedicado en la misma región. Root Directory `spikes/spike-01`, build `npm ci --ignore-scripts && npm run build`, inicio `npm start`. Configurar `ORIGIN` con la URL HTTPS efectiva para las peticiones que llegan desde el proxy. [Servicios web](https://render.com/docs/web-services)

El responsable autoriza el SHA y el destino. La URL del jurado se publica manualmente desde el SHA aprobado de `main`, con el alcance y las pruebas de V-10 registrados. Una prueba remota de una rama de tarea requiere autorización expresa. [Convenciones](../../docs/PROJECT_CONVENTIONS.md#git-y-atribución) · [V-10](../../docs/TEST_PLAN.md)

El operador configura `DATABASE_URL` y `SPIKE_ACCESS_TOKEN` como variables privadas de ejecución del destino. La primera apunta a una base PostgreSQL exclusiva del ensayo y la segunda es un token aleatorio de uso restringido al operador. Mantener ambos valores fuera del repositorio y del chat. La sonda acepta peticiones a `/api` por HTTPS o loopback, con la cabecera `Authorization: Bearer` seguida del token. El cuerpo de los `POST` es JSON.

| Acción en `POST /api` | Campos | Comprobación |
| --- | --- | --- |
| `preparar` | `accion` | Crear el esquema y el seed. Repetir para comprobar que conserva el estado. |
| `registrar` | `accion`, `id` sintético con prefijo `alumno-` | Crear alumno y su acceso a bienvenida. Un ID duplicado recibe `409`. |
| `sesion` | `accion`, `id` del alumno o `admin-spike` | Conservar la cookie por separado para cada perfil. |
| `conceder`, `revocar` | `accion`, `id` del alumno | Enviar la cookie admin. Con cookie alumno se recibe `403`. |
| `progreso` | `accion`, `segundos` entero entre 0 y 46 | Enviar la cookie alumno con lectura vigente. |

`GET /api` con la cookie del alumno permite comparar lectura y avance antes y después de reiniciar o redesplegar. La respuesta omite el avance mientras la lectura está revocada. Registrar el SHA, el destino, el consumo antes y después, la latencia observada y el resultado de restaurar una copia. El respaldo local de la prueba es una copia PGlite. Para el destino PostgreSQL, ensayar una exportación y restauración lógica con el operador. [Registro de resultados](../../docs/UPDATES.md)
