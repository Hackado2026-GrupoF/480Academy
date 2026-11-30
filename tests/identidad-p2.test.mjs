import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { createAcademia } from '../src/lib/server/academia.mjs';
import { createStudentBatch, recordNeonRevocation } from '../src/lib/server/cuentas-p2.mjs';
import {
  createGoogleAuth, googleConfig, linkNeonPassword, provisionGoogleIdentity, readAccountMethods,
} from '../src/lib/server/google-auth.mjs';
import { migrateDatabase } from '../src/lib/server/migrations.mjs';
import { seedDemo } from '../src/lib/server/seed.mjs';

let db;
let academia;
const origin = 'https://preview.480academy.example';
const fakeConfiguration = {
  GOOGLE_CLIENT_ID: 'oidc-fixture.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: randomBytes(32).toString('hex'),
  ACADEMY_GOOGLE_ORIGINS: origin,
};
const status = (value) => (failure) => failure.status === value;

before(async () => {
  db = new PGlite();
  await migrateDatabase(db);
  await seedDemo(db, { local: true });
  academia = createAcademia(db);
});

after(async () => {
  await db?.close();
});

function eventOf(path, browser = new Map(), method = 'POST', requestOrigin = origin) {
  const url = new URL(path, origin);
  const cookieOptions = new Map();
  return {
    url,
    cookieOptions,
    request: new Request(url, { method, headers: { origin: requestOrigin } }),
    cookies: {
      get(name) { return browser.get(name); },
      set(name, value, options) {
        browser.set(name, value);
        cookieOptions.set(name, options);
      },
      delete(name) { browser.delete(name); },
    },
  };
}

test('Google habilita solo orígenes HTTPS autorizados y valida estado, PKCE e identidad', async (t) => {
  const browser = new Map();
  const startEvent = eventOf('/acceso/google', browser);
  assert.equal(googleConfig(eventOf('https://stale.480academy.example'), fakeConfiguration), null);
  assert.equal(googleConfig(eventOf('http://preview.480academy.example'), fakeConfiguration), null);
  const denied = createGoogleAuth(eventOf('/acceso/google', browser, 'POST', 'https://otro.example'), db, fakeConfiguration);
  await assert.rejects(denied.start(), status(403));
  const authorize = new URL(await createGoogleAuth(startEvent, db, fakeConfiguration).start());
  assert.equal(authorize.origin, 'https://accounts.google.com');
  assert.equal(authorize.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(authorize.searchParams.get('redirect_uri'), origin + '/acceso/google/retorno');
  assert.equal([...startEvent.cookieOptions.values()][0].sameSite, 'lax');
  assert.equal([...startEvent.cookieOptions.values()][0].httpOnly, true);
  const cookieBeforeReturn = new Map(browser);
  const state = authorize.searchParams.get('state');
  const nonce = authorize.searchParams.get('nonce');
  const { privateKey, publicKey } = await generateKeyPair('RS256');
  const jwk = await exportJWK(publicKey);
  jwk.kid = 'google-p2-fixture';
  const signed = await new SignJWT({ email: 'OIDC.FIXTURE@gmail.com', email_verified: true, nonce, name: 'Cuenta OIDC' })
    .setProtectedHeader({ alg: 'RS256', kid: jwk.kid })
    .setIssuer('https://accounts.google.com')
    .setAudience(fakeConfiguration.GOOGLE_CLIENT_ID)
    .setSubject('google-oidc-fixture')
    .setIssuedAt()
    .setExpirationTime('1m')
    .sign(privateKey);

  t.mock.method(globalThis, 'fetch', async (resource, options) => {
    const url = new URL(resource instanceof Request ? resource.url : resource);
    if (url.origin === 'https://www.googleapis.com') return Response.json({ keys: [jwk] });
    assert.equal(url.href, 'https://oauth2.googleapis.com/token');
    const body = new URLSearchParams(options.body);
    assert.equal(body.get('code'), 'demo-one-time-code');
    assert.ok(body.get('code_verifier').length >= 43);
    return Response.json({ id_token: signed });
  });

  const callbackPath = '/acceso/google/retorno?code=demo-one-time-code&state=';
  const wrongState = eventOf(callbackPath + 'invalid', browser, 'GET');
  await assert.rejects(createGoogleAuth(wrongState, db, fakeConfiguration).finish(), status(401));
  const callback = eventOf(callbackPath + state, browser, 'GET');
  assert.equal(await createGoogleAuth(callback, db, fakeConfiguration).finish(), '/mis-cursos');
  const current = createGoogleAuth(eventOf('/mis-cursos', browser, 'GET'), db, fakeConfiguration);
  const session = await current.getUser();
  assert.equal(session.role, 'student');
  assert.equal(session.email, 'oidc.fixture@gmail.com');
  assert.equal(session.emailVerified, true);
  assert.deepEqual(Object.keys(session).sort(), ['id', 'name', 'role']);
  assert.equal((await academia.getCatalog(session.id)).find(({ id }) => id === 'bienvenida').access, 'read');
  const replay = eventOf(callbackPath + state, cookieBeforeReturn, 'GET');
  await assert.rejects(createGoogleAuth(replay, db, fakeConfiguration).finish(), status(401));
  await current.signOut();
  assert.equal(await createGoogleAuth(eventOf('/mis-cursos', browser, 'GET'), db, fakeConfiguration).getUser(), null);
});

test('el vínculo es explícito, respeta el correo y permite un segundo método en el mismo perfil', async () => {
  const identity = { id: randomUUID(), email: 'vinculo@gmail.com', name: 'Cuenta existente' };
  const existing = await academia.provision(identity);
  const google = { subject: 'google-linked-fixture', email: identity.email.toUpperCase(), name: 'Cuenta Google', authoritative: true };
  await assert.rejects(db.transaction((tx) => provisionGoogleIdentity(tx, google)), status(409));
  await assert.rejects(db.transaction((tx) => provisionGoogleIdentity(tx, { ...google, email: 'otro@gmail.com' },
    { userId: existing.id })), status(409));
  assert.equal(await db.transaction((tx) => provisionGoogleIdentity(tx, google, { userId: existing.id })), existing.id);
  assert.equal(await db.transaction((tx) => provisionGoogleIdentity(tx, google)), existing.id);
  const googleOnly = { subject: 'google-password-fixture', name: 'Alterna acceso', email: 'dos.accesos@gmail.com', authoritative: true };
  const googleUser = await db.transaction((tx) => provisionGoogleIdentity(tx, googleOnly));
  const emailIdentity = { ...googleOnly, id: randomUUID() };
  await db.transaction((tx) => linkNeonPassword(tx, googleUser, emailIdentity));
  assert.equal((await academia.provision(emailIdentity)).id, googleUser);
  assert.deepEqual(await readAccountMethods(db, googleUser), { email: googleOnly.email, passwordLinked: true, googleLinked: true });
});

test('los lotes son reintentables y la reserva de alta impide duplicados entre métodos', async () => {
  const batchId = randomUUID();
  const generate = () => db.transaction((tx) => createStudentBatch(tx, { batchId, count: 3 }));
  const batch = await generate();
  assert.deepEqual(await generate(), batch);
  assert.equal(batch.users.length, 3);
  assert.equal(new Set(batch.users.map(({ email }) => email)).size, 3);
  assert.ok(batch.users.every(({ role, accessStatus }) => role === 'student' && accessStatus === 'sin acceso'));
  assert.match(batch.csv, /^id,nombre,correo,lote,rol,estado_acceso\r\n/u);
  const ids = batch.users.map(({ id }) => id);
  for (const table of ['read_grants', 'teaching_assignments', 'google_identities']) {
    const { rows } = await db.query('SELECT 1 FROM academy.' + table + ' WHERE user_id = ANY($1::text[])', [ids]);
    assert.equal(rows.length, 0);
  }
  const reservation = { id: randomUUID(), email: 'pendiente@gmail.com', name: 'Correo pendiente' };
  assert.deepEqual(await academia.registerEmail(reservation.email, async () => ({ identity: reservation, verified: false })),
    { requiresVerification: true });
  const google = { subject: 'google-reserved-fixture', email: reservation.email, name: reservation.name, authoritative: true };
  await assert.rejects(db.transaction((tx) => provisionGoogleIdentity(tx, google)), status(409));
  assert.equal((await academia.provision(reservation)).name, reservation.name);
});

test('una baja bloquea sesiones y un Google administrador vinculado cuenta para la protección', async () => {
  const admin = 'admin-demo';
  const identity = { id: randomUUID(), email: 'baja-neon@480academy.example', name: 'Baja Neon' };
  const old = await academia.provision(identity);
  await db.transaction(async (tx) => {
    await recordNeonRevocation(tx, identity.id);
    await tx.query('UPDATE academy.users SET pending_delete_at = now() WHERE id = $1', [old.id]);
  });
  await assert.rejects(academia.provision(identity), status(401));
  await assert.rejects(academia.withProfileAccess(old.id, () => true), status(401));
  await db.query('DELETE FROM academy.read_grants WHERE user_id = $1', [old.id]);
  await db.query('DELETE FROM academy.users WHERE id = $1', [old.id]);
  await assert.rejects(academia.provision(identity), status(401));

  const google = { subject: 'google-admin-fixture', name: 'Administración Google', email: 'admin.google@gmail.com', authoritative: true };
  const elected = await db.transaction((tx) => provisionGoogleIdentity(tx, google));
  await academia.setRole(admin, elected, 'admin');
  await db.query("UPDATE academy.users SET pending_delete_at = now() WHERE id = $1", [admin]);
  const protectedAdmin = (failure) => failure.code === '23514' && failure.constraint === 'academy_keep_linked_admin';
  await assert.rejects(db.query('DELETE FROM academy.google_identities WHERE subject = $1', [google.subject]), protectedAdmin);
  await db.query('UPDATE academy.users SET pending_delete_at = NULL WHERE id = $1', [admin]);
  const startedBeforeDeletion = new Date(Date.now() - 60_000);
  await db.query('DELETE FROM academy.google_identities WHERE subject = $1', [google.subject]);
  await assert.rejects(db.transaction((tx) => provisionGoogleIdentity(tx, google, { startedAt: startedBeforeDeletion })), status(401));
});
