import { AcademiaError, createAcademia } from '$lib/server/academia.mjs';
import { createNeonAuth } from '$lib/server/auth.mjs';
import { getDatabase } from '$lib/server/database.mjs';
import { createLocalAuth, isLocalDemoRequest } from '$lib/server/demo-local.mjs';

export async function handle({ event, resolve }) {
  const db = process.env.DATABASE_URL ? getDatabase() : null;
  const localDemo = db !== null && isLocalDemoRequest(event);
  const academia = db ? createAcademia(db) : null;
  const auth = localDemo ? createLocalAuth(event, db) : createNeonAuth(event, academia);
  event.locals.academia = academia;
  event.locals.localDemo = localDemo;
  event.locals.auth = auth;
  event.locals.user = null;

  const publicVerification = event.route.id === '/certificados/[token]';
  if (!publicVerification && !event.url.pathname.startsWith('/api/auth/')) {
    try {
      event.locals.user = await auth.getUser();
    } catch (failure) {
      if (!(failure instanceof AcademiaError) || failure.status >= 500) {
        return new Response('La sesión no está disponible en este momento.', {
          status: 503,
          headers: { 'cache-control': 'private, no-store', 'content-type': 'text/plain; charset=utf-8' },
        });
      }
    }
  }

  const response = await resolve(event);
  const headers = new Headers(response.headers);
  headers.set('cache-control', 'private, no-store');
  if (publicVerification) headers.set('referrer-policy', 'no-referrer');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
