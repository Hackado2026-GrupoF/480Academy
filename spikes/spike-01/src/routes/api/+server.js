import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { json } from '@sveltejs/kit';
import {
  cambiarLectura,
  crearSesion,
  guardarAvance,
  leerSesion,
  preparar,
  registrar,
} from '$lib/server/postgres.js';

const COOKIE = 'spike01-sesion';
const DURACION_SESION = 3600;

function hash(texto) {
  return createHash('sha256').update(texto).digest();
}

function autorizarOperador(request, url) {
  const token = process.env.SPIKE_ACCESS_TOKEN;
  const cabecera = request.headers.get('authorization');
  const transporteLocal = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  return Boolean(token && cabecera && (transporteLocal || url.protocol === 'https:') &&
    timingSafeEqual(hash(cabecera), hash(`Bearer ${token}`)));
}

function responder(status, datos = {}) {
  return json(datos, { status, headers: { 'cache-control': 'no-store' } });
}

function esAlumno(id) {
  return typeof id === 'string' && /^alumno-[a-z0-9-]{1,32}$/.test(id);
}

async function sesionActual(cookies) {
  const token = cookies.get(COOKIE);
  return token ? leerSesion(hash(token).toString('hex')) : undefined;
}

export async function GET({ request, cookies, url }) {
  if (!autorizarOperador(request, url)) return responder(401);

  try {
    const perfil = await sesionActual(cookies);
    if (!perfil) return responder(401);

    const { id, rol, bienvenida, lectura, avance } = perfil;
    return responder(200, { id, rol, bienvenida, lectura, ...(lectura && { avance }) });
  } catch {
    return responder(503, { error: 'PostgreSQL no está disponible.' });
  }
}

export async function POST({ request, cookies, url }) {
  if (!autorizarOperador(request, url)) return responder(401);

  const datos = await request.json().catch(() => null);
  const { accion, id, segundos } = datos ?? {};

  try {
    switch (accion) {
      case 'preparar':
        await preparar();
        return responder(200);

      case 'registrar':
        if (!esAlumno(id)) return responder(400);
        return responder(await registrar(id) ? 201 : 409);

      case 'sesion': {
        if (id !== 'admin-spike' && !esAlumno(id)) return responder(400);
        const token = randomBytes(32).toString('hex');
        const caducidad = new Date(Date.now() + DURACION_SESION * 1000);
        if (!await crearSesion(id, hash(token).toString('hex'), caducidad)) return responder(404);

        cookies.set(COOKIE, token, {
          path: '/api',
          maxAge: DURACION_SESION,
          httpOnly: true,
          sameSite: 'strict',
          secure: url.protocol === 'https:',
        });
        return responder(200);
      }

      case 'conceder':
      case 'revocar': {
        if (!esAlumno(id)) return responder(400);
        const perfil = await sesionActual(cookies);
        if (perfil?.rol !== 'admin') return responder(403);
        return responder(await cambiarLectura(id, accion === 'conceder') ? 200 : 404);
      }

      case 'progreso': {
        if (!Number.isInteger(segundos) || segundos < 0 || segundos > 46) return responder(400);
        const perfil = await sesionActual(cookies);
        if (perfil?.rol !== 'alumno') return responder(403);
        return responder(await guardarAvance(perfil.id, segundos) ? 200 : 403);
      }

      default:
        return responder(400);
    }
  } catch {
    return responder(503, { error: 'PostgreSQL no está disponible.' });
  }
}
