import { AcademiaError, createAcademia } from '$lib/server/academia.mjs';
import { createNeonAuth } from '$lib/server/auth.mjs';
import { getDatabase } from '$lib/server/database.mjs';
import { createLocalAuth, isLocalDemoRequest } from '$lib/server/demo-local.mjs';
import { createGoogleAuth } from '$lib/server/google-auth.mjs';
import { extractNeonAuthCookies } from '@neondatabase/auth/server';

function hostedAuth(event, academia, google) {
  const password = createNeonAuth(event, academia);
  return {
    ...password,
    getUser: async () => (await google.getUser()) ?? password.getUser(),
    isRecent: async (userId) => (await google.isRecent(userId)) || password.isRecent(userId),
    async signIn(fields) {
      await password.signIn(fields);
      await google.signOut();
    },
    async recover(fields) {
      await password.recover(fields);
      await google.signOut();
    },
    async signUp(fields) {
      const registration = await password.signUp(fields);
      await google.signOut();
      return registration;
    },
    async signOut() {
      await google.signOut();
      if (extractNeonAuthCookies(event.request.headers.get('cookie') ?? '')) await password.signOut();
    },
  };
}

export async function handle({ event, resolve }) {
  const db = process.env.DATABASE_URL ? getDatabase() : null;
  const localDemo = db !== null && isLocalDemoRequest(event);
  const academia = db ? createAcademia(db) : null;
  const google = createGoogleAuth(event, localDemo ? null : db);
  const auth = localDemo ? createLocalAuth(event, db) : hostedAuth(event, academia, google);
  event.locals.academia = academia;
  event.locals.localDemo = localDemo;
  event.locals.auth = auth;
  event.locals.google = google;
  event.locals.user = null;

  const publicVerification = event.route.id === '/certificados/[token]';
  const googleReturn = event.route.id === '/acceso/google/retorno';
  if (!publicVerification && !googleReturn && !event.url.pathname.startsWith('/api/auth/')) {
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
  if (publicVerification || googleReturn) headers.set('referrer-policy', 'no-referrer');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
