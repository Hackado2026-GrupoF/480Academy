import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const localhost = '127.0.0.1';
const raiz = new URL('../', import.meta.url);

async function buscarPuerto() {
  const servidor = createServer().listen(0, localhost);
  await once(servidor, 'listening');
  const { port } = servidor.address();
  servidor.close();
  await once(servidor, 'close');
  return port;
}

async function arrancarWeb(t, databaseUrl, acceso) {
  const puerto = await buscarPuerto();
  const origin = `http://${localhost}:${puerto}`;
  const proceso = spawn(process.execPath, ['build'], {
    cwd: raiz,
    env: {
      SystemRoot: process.env.SystemRoot,
      NODE_ENV: 'production',
      HOST: localhost,
      PORT: String(puerto),
      ORIGIN: origin,
      DATABASE_URL: databaseUrl,
      SPIKE_ACCESS_TOKEN: acceso,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  const salida = once(proceso, 'exit');
  const parar = async () => {
    if (proceso.exitCode === null && proceso.signalCode === null) proceso.kill();
    await salida;
  };
  t.after(parar);

  let mensajes = '';
  proceso.stdout.on('data', (chunk) => { mensajes += chunk; });
  proceso.stderr.on('data', (chunk) => { mensajes += chunk; });
  for (let intento = 0; intento < 80 && proceso.exitCode === null; intento += 1) {
    const respuesta = await fetch(origin, { signal: AbortSignal.timeout(1000) }).catch(() => null);
    if (respuesta?.ok) {
      const pagina = await respuesta.text();
      assert.match(pagina, /C02-V03/);
      assert.match(pagina, /C03-V03/);
      return { origin, parar };
    }
    await setTimeout(100);
  }
  throw new Error(`La web del ensayo no arrancó. ${mensajes.trim()}`);
}

function cliente(web, acceso) {
  return async ({ datos, cookie, autorizar = true } = {}) => {
    const headers = {};
    if (autorizar) headers.authorization = `Bearer ${acceso}`;
    if (cookie) headers.cookie = cookie;
    if (datos) headers['content-type'] = 'application/json';
    return fetch(`${web.origin}/api`, {
      method: datos ? 'POST' : 'GET',
      headers,
      body: datos ? JSON.stringify(datos) : undefined,
      signal: AbortSignal.timeout(8000),
    });
  };
}

test('conserva sesiones, concesión y avance tras reinicio y restaura una copia sintética', { timeout: 45000 }, async (t) => {
  const temporal = await realpath(tmpdir());
  const directorio = await mkdtemp(join(temporal, '480academy-spike01-'));
  const rutaDb = join(directorio, 'pg');
  const puertoDb = await buscarPuerto();
  let db;
  let servidorDb;
  let web;
  t.after(async () => {
    await web?.parar();
    await servidorDb?.stop();
    if (db && !db.closed) await db.close();
    assert.equal(dirname(await realpath(directorio)), temporal);
    await rm(directorio, { recursive: true, maxRetries: 3 });
  });

  const acceso = randomBytes(32).toString('hex');
  const databaseUrl = `postgresql://postgres@${localhost}:${puertoDb}/postgres`;
  const iniciar = async () => {
    db = await PGlite.create(rutaDb);
    servidorDb = new PGLiteSocketServer({ db, host: localhost, port: puertoDb });
    await servidorDb.start();
    web = await arrancarWeb(t, databaseUrl, acceso);
    return cliente(web, acceso);
  };

  let pedir = await iniciar();
  const id = 'alumno-ensayo';
  const ejecutar = (accion, campos, cookie) => pedir({ datos: { accion, ...campos }, cookie });
  assert.equal((await pedir({ datos: { accion: 'preparar' }, autorizar: false })).status, 401);
  assert.equal((await ejecutar('preparar')).status, 200);
  assert.equal((await ejecutar('preparar')).status, 200);
  assert.equal((await ejecutar('registrar', { id })).status, 201);
  assert.equal((await ejecutar('registrar', { id })).status, 409);

  const altaSesion = await ejecutar('sesion', { id });
  assert.equal(altaSesion.status, 200);
  const cookieAlumno = altaSesion.headers.get('set-cookie');
  assert.match(cookieAlumno, /HttpOnly/i);
  assert.match(cookieAlumno, /SameSite=Strict/i);
  const alumno = cookieAlumno.split(';', 1)[0];
  const altaAdmin = await ejecutar('sesion', { id: 'admin-spike' });
  assert.equal(altaAdmin.status, 200);
  const admin = altaAdmin.headers.get('set-cookie').split(';', 1)[0];
  assert.notEqual(admin, alumno);

  const bloqueado = { id, rol: 'alumno', bienvenida: true, lectura: false };
  assert.deepEqual(await (await pedir({ cookie: alumno })).json(), bloqueado);
  assert.equal((await ejecutar('conceder', { id }, alumno)).status, 403);
  assert.equal((await ejecutar('progreso', { segundos: 15 }, alumno)).status, 403);
  assert.equal((await ejecutar('conceder', { id }, admin)).status, 200);
  assert.equal((await ejecutar('progreso', { segundos: 15 }, alumno)).status, 200);
  assert.equal((await ejecutar('preparar')).status, 200);

  await web.parar();
  await servidorDb.stop();
  await db.close();
  pedir = await iniciar();

  const concedido = { ...bloqueado, lectura: true, avance: 15 };
  assert.deepEqual(await (await pedir({ cookie: alumno })).json(), concedido);
  const nuevaSesion = await ejecutar('sesion', { id });
  assert.equal(nuevaSesion.status, 200);
  const alumnoNuevaSesion = nuevaSesion.headers.get('set-cookie').split(';', 1)[0];
  assert.deepEqual(await (await pedir({ cookie: alumnoNuevaSesion })).json(), concedido);
  assert.equal((await ejecutar('revocar', { id }, admin)).status, 200);
  assert.equal((await ejecutar('progreso', { segundos: 16 }, alumno)).status, 403);
  assert.deepEqual(await (await pedir({ cookie: alumno })).json(), bloqueado);
  assert.equal((await ejecutar('conceder', { id }, admin)).status, 200);
  assert.deepEqual(await (await pedir({ cookie: alumno })).json(), concedido);

  await web.parar();
  await servidorDb.stop();
  servidorDb = undefined;
  const copia = await db.dumpDataDir();
  await db.close();
  db = await PGlite.create({ loadDataDir: copia });
  const { rows } = await db.query('SELECT lectura, avance FROM spike01.perfiles WHERE id = $1', [id]);
  assert.deepEqual(rows, [{ lectura: true, avance: 15 }]);
});
