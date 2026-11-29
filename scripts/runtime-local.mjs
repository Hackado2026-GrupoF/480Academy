import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { setTimeout } from 'node:timers/promises';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { createDatabase } from '../src/lib/server/database.mjs';
import { migrateDatabase, migrateLocalAuth } from '../src/lib/server/migrations.mjs';
import { seedDemo } from '../src/lib/server/seed.mjs';

const host = '127.0.0.1';
const project = new URL('../', import.meta.url);

async function freePort() {
  const server = createServer().listen(0, host);
  await once(server, 'listening');
  const { port } = server.address();
  const closed = once(server, 'close');
  server.close();
  await closed;
  return port;
}

export async function startLocalRuntime({ dataDir, port } = {}) {
  if (process.env.VERCEL) throw new Error('El ensayo local solo se inicia en loopback.');
  const db = dataDir ? await PGlite.create(dataDir) : await PGlite.create();
  let socket;
  let web;
  let logs = '';
  let origin;

  async function stopWeb() {
    if (!web) return;
    const { process: child, stopped } = web;
    web = null;
    if (child.exitCode === null && child.signalCode === null && child.pid) child.kill();
    await stopped;
  }

  async function close() {
    try {
      await stopWeb();
    } finally {
      try {
        await socket?.stop();
      } finally {
        if (!db.closed) await db.close();
      }
    }
  }

  try {
    const postgresPort = await freePort();
    socket = new PGLiteSocketServer({ db, host, port: postgresPort });
    await socket.start();
    const connectionString = 'postgresql://postgres@' + host + ':' + postgresPort + '/postgres';
    const client = createDatabase(connectionString);
    try {
      await migrateDatabase(client);
      await migrateLocalAuth(client);
      await seedDemo(client, { local: true });
    } finally {
      await client.close();
    }

    const webPort = port ?? await freePort();
    origin = 'http://' + host + ':' + webPort;
    async function startWeb() {
      const env = {
        NODE_ENV: 'production', HOST: host, PORT: String(webPort), ORIGIN: origin,
        DATABASE_URL: connectionString, ACADEMY_LOCAL_DEMO: '1',
      };
      if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
      const child = spawn(process.execPath, ['build'], {
        cwd: project, env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
      });
      const stopped = once(child, 'close').catch((error) => { logs += error.message; });
      web = { process: child, stopped };
      const collect = (chunk) => { logs = (logs + chunk).slice(-4000); };
      child.stdout.on('data', collect);
      child.stderr.on('data', collect);
      for (let i = 0; i < 75 && child.exitCode === null && child.signalCode === null && child.pid; i += 1) {
        const ready = await fetch(origin + '/acceso', {
          signal: AbortSignal.timeout(900), redirect: 'manual',
        }).catch(() => null);
        if (ready) {
          await ready.body?.cancel();
          if (ready.ok) return;
        }
        await setTimeout(120);
      }
      throw new Error('La aplicación local no arrancó. ' + logs.trim());
    }

    await startWeb();
    return {
      origin, db, close, stopWeb,
      async restart() {
        await stopWeb();
        await startWeb();
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}
