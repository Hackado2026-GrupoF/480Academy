import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { NEON_AUTH_SESSION_COOKIE_NAME } from '@neondatabase/auth/server';
import { createAcademia } from '../src/lib/server/academia.mjs';
import { createNeonAuth, handleAuthEndpoint } from '../src/lib/server/auth.mjs';
import { createLocalAuth, isLocalDemoRequest } from '../src/lib/server/demo-local.mjs';
import { migrateDatabase, migrateLocalAuth } from '../src/lib/server/migrations.mjs';
import { seedDemo } from '../src/lib/server/seed.mjs';

let db;
let academy;
before(async () => {
  db = new PGlite();
  await migrateDatabase(db);
  await migrateDatabase(db);
  await migrateLocalAuth(db);
  await seedDemo(db, { local: true });
  academy = createAcademia(db);
});
after(async () => db?.close());

const admin = 'admin-demo';
const student = 'alumna-demo';
const teacher = 'docente-demo';
const otherTeacher = 'docente-dos';
const status = (expected) => (failure) => failure.status === expected;
const profileFields = ['id', 'name', 'role'];

test('el alta entrega un perfil de estudiante y bienvenida atómicos por identidad', async () => {
  const identity = { id: randomUUID(), email: ' Primera@480academy.example ', name: 'Primera Demo', role: 'admin' };
  const profile = await academy.provision(identity);
  assert.deepEqual(Object.keys(profile).sort(), profileFields);
  assert.equal(profile.role, 'student');
  assert.equal((await academy.provision(identity)).id, profile.id);
  const { rows: [stored] } = await db.query(
    'SELECT u.email, g.course_id FROM academy.users u JOIN academy.read_grants g ON g.user_id = u.id WHERE u.id = $1',
    [profile.id],
  );
  assert.deepEqual(stored, { email: 'primera@480academy.example', course_id: 'bienvenida' });
  await assert.rejects(academy.provision({ ...identity, id: randomUUID() }), status(409));
  await assert.rejects(
    academy.provision({ ...identity, id: randomUUID(), email: 'ADMIN@480academy.example' }),
    status(409),
  );
});

test('la bienvenida se clasifica y se mueve tras una visita autorizada', async () => {
  const user = await academy.provision({ id: randomUUID(), email: 'visita@480academy.example', name: 'Visita Demo' });
  const initial = await academy.getCatalog(user.id);
  assert.equal(initial.find(({ id }) => id === 'bienvenida').group, 2);
  assert.equal(initial.some(({ id }) => id === 'borrador'), false);
  assert.deepEqual(Object.keys(initial.find(({ id }) => id === 'mecanica')).sort(),
    ['access', 'action', 'group', 'id', 'kind', 'summary', 'title']);
  const forum = await academy.getForum(user.id, 'bienvenida');
  assert.equal(forum.posts[0].title, 'Presentaciones');
  const updated = await academy.getCatalog(user.id);
  assert.equal(updated.find(({ id }) => id === 'bienvenida').group, 3);
});

test('la ruta de recurso revalida el curso real y conserva las visitas bajo revocación', async () => {
  await assert.rejects(academy.getCourse(student, 'mecanica'), status(403));
  await assert.rejects(academy.getVideo(student, 'bienvenida', 'diferencial'), status(404));
  await assert.rejects(academy.getTopic(student, 'bienvenida', 'tecnica'), status(404));
  await assert.rejects(academy.getVideo(student, 'mecanica', 'diferencial'), status(403));
  const { rows } = await db.query(
    'SELECT course_id FROM academy.course_visits WHERE user_id = $1 AND course_id = $2',
    [student, 'mecanica'],
  );
  assert.equal(rows.length, 0);
  await academy.setReadGrant(admin, student, 'mecanica', true);
  assert.equal((await academy.getCatalog(student)).find(({ id }) => id === 'mecanica').group, 4);
  const video = await academy.getVideo(student, 'mecanica', 'diferencial');
  assert.deepEqual(video.progress, { resumeSeconds: 0, seen: false, seenOrigin: null, revision: 0 });
  assert.deepEqual(video.questions[0], { id: 'p0:diferencial:8', atSeconds: 8, everySeconds: null, untilSeconds: 45.79 });
  await academy.setReadGrant(admin, student, 'mecanica', false);
  await assert.rejects(academy.withVideoAccess(student, 'mecanica', 'diferencial', () => 'inesperado'), status(403));
  assert.equal((await academy.getCatalog(student)).find(({ id }) => id === 'mecanica').group, 5);
  await academy.setReadGrant(admin, student, 'mecanica', true);
  assert.equal((await academy.getCatalog(student)).find(({ id }) => id === 'mecanica').group, 3);
});

test('la administración y las asignaciones docentes se validan por separado', async () => {
  await assert.rejects(academy.getAdmin(teacher), status(403));
  await assert.rejects(academy.setRole(teacher, teacher, 'admin'), status(403));
  await assert.rejects(academy.setReadGrant(student, student, 'mecanica', true), status(403));
  await assert.rejects(academy.withCourseAccess(student, 'pintura', 'edit', () => 'inesperado'), status(403));
  assert.equal((await academy.getCourse(admin, 'bienvenida')).mayEdit, true);
  await assert.rejects(academy.withCourseAccess(admin, 'mecanica', 'edit', () => 'inesperado'), status(403));
  await assert.rejects(academy.setRole(admin, admin, 'student'), status(403));
  const created = await academy.createCourse(admin, { id: 'curso-vacio', title: 'Curso vacío', kind: 'thematic' });
  assert.equal(created.publishedAt, null);
  await assert.rejects(academy.getCourse(admin, created.id), status(404));
  await academy.setTeachingAssignment(admin, teacher, created.id, true);
  assert.deepEqual((await academy.getCourse(teacher, created.id)).items, []);
  assert.equal((await academy.getAdmin(admin)).users.every(({ id }) => typeof id === 'string'), true);
});

test('una base existente conserva al menos un administrador vinculado al cambiar roles o borrar perfiles', async (t) => {
  const existing = await PGlite.create();
  t.after(() => existing.close());
  await existing.exec(`
    CREATE SCHEMA academy;
    CREATE TABLE academy.schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
    INSERT INTO academy.schema_migrations (id) VALUES ('001-academy');
  `);
  await existing.exec(await readFile(new URL('../migrations/001-academy.sql', import.meta.url), 'utf8'));
  await existing.query(`
    INSERT INTO academy.users (id,auth_subject,email,name,role) VALUES
      ('operativo','local:operativo','operativo@480academy.example','Operativo','admin'),
      ('sin-identidad',NULL,'sin-identidad@480academy.example','Sin identidad','admin')
  `);
  await migrateDatabase(existing);
  await migrateDatabase(existing);
  const upgraded = await existing.query('SELECT id FROM academy.schema_migrations ORDER BY id');
  assert.deepEqual(upgraded.rows.slice(0, 3), [
    { id: '001-academy' }, { id: '002-admin-protection' }, { id: '003-p1-profile' },
  ]);

  const service = createAcademia(existing);
  const protectedAdmin = { code: '23514', constraint: 'academy_keep_linked_admin' };
  await assert.rejects(service.setRole('sin-identidad', 'operativo', 'teacher'), status(409));
  await assert.rejects(existing.query("UPDATE academy.users SET role='student' WHERE id='operativo'"), protectedAdmin);
  await assert.rejects(existing.query("DELETE FROM academy.users WHERE id='operativo'"), protectedAdmin);

  await existing.query(`
    INSERT INTO academy.users (id,auth_subject,email,name,role) VALUES
      ('respaldo','local:respaldo','respaldo@480academy.example','Respaldo','admin'),
      ('baja','local:baja','baja@480academy.example','Baja de prueba','admin')
  `);
  const deletion = await existing.query("DELETE FROM academy.users WHERE id='baja' RETURNING id");
  assert.deepEqual(deletion.rows, [{ id: 'baja' }]);
  await assert.rejects(service.setRole('operativo', 'operativo', 'teacher'), status(403));
  await assert.rejects(service.setRole('respaldo', 'respaldo', 'admin'), status(403));
  await assert.rejects(existing.query("DELETE FROM academy.users WHERE role='admin'"), protectedAdmin);

  const crossed = await Promise.allSettled([
    service.setRole('operativo', 'respaldo', 'teacher'),
    service.setRole('respaldo', 'operativo', 'student'),
  ]);
  assert.equal(crossed.filter(({ status }) => status === 'fulfilled').length, 1);
  const denied = crossed.find(({ status }) => status === 'rejected');
  assert.equal(denied.reason.status, 403);
  const remaining = await existing.query("SELECT id FROM academy.users WHERE role='admin' AND auth_subject IS NOT NULL");
  assert.equal(remaining.rows.length, 1);
  await assert.rejects(existing.query('DELETE FROM academy.users WHERE id=$1', [remaining.rows[0].id]), protectedAdmin);
});

test('el seed y los cambios de rol preservan la lectura y las revocaciones independientes', async () => {
  const courseId = 'pintura';
  assert.equal((await academy.getCourse(teacher, courseId)).mayEdit, true);
  assert.equal((await academy.getCourse(otherTeacher, courseId)).mayEdit, true);
  await academy.setReadGrant(admin, teacher, courseId, true);
  await academy.setReadGrant(admin, student, courseId, false);
  await academy.setTeachingAssignment(admin, teacher, courseId, false);
  await seedDemo(db, { local: true });
  assert.equal((await academy.getCourse(teacher, courseId)).mayEdit, false);
  assert.equal((await academy.getCourse(otherTeacher, courseId)).mayEdit, true);
  await assert.rejects(academy.getCourse(student, courseId), status(403));
  await academy.setRole(admin, otherTeacher, 'student');
  await assert.rejects(academy.getCourse(otherTeacher, courseId), status(403));
  await seedDemo(db, { local: true });
  assert.equal((await academy.getUser(otherTeacher)).role, 'student');
  assert.equal((await academy.getCourse(teacher, courseId)).mayEdit, false);
});

function eventOf(path, { base = 'http://127.0.0.1:4173', address = '127.0.0.1', origin = base,
  method = 'POST', browserCookies = new Map(), cookie = '', body } = {}) {
  const url = new URL(path, base);
  const cookieOptions = new Map();
  const headers = new Headers({ origin, cookie });
  if (body !== undefined) headers.set('content-type', 'application/json');
  return {
    url,
    request: new Request(url, { method, headers, body: JSON.stringify(body) }),
    getClientAddress: () => address,
    params: { path: path.replace(/^\/api\/auth\//u, '') },
    locals: {},
    cookies: {
      get: (name) => browserCookies.get(name),
      set(name, value, options) {
        browserCookies.set(name, value);
        cookieOptions.set(name, options);
      },
      delete: (name) => browserCookies.delete(name),
    },
    browserCookies,
    cookieOptions,
  };
}

test('Neon Auth registra los problemas de configuración solo en el servidor y sin valores', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const event = eventOf('/api/auth/sign-in/email', {
    base: 'https://preview.480academy.example',
    body: { email: 'diagnostico@480academy.example', password: 'x' },
  });
  const auth = createNeonAuth(event, null, {
    ACADEMY_LOCAL_DEMO: '1',
    NEON_AUTH_BASE_URL: 'https://prueba:ejemplo@auth.480academy.example/',
    NEON_AUTH_COOKIE_SECRET: 'clave-sintetica',
  });
  event.locals.auth = auth;
  assert.equal(auth.getUser(), null);
  assert.equal(warn.mock.callCount(), 0);

  const response = await handleAuthEndpoint(event);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { message: 'El acceso aún no está configurado.' });
  assert.deepEqual(warn.mock.calls.map((call) => call.arguments), [[
    '[480Academy] Configuración de Neon Auth:',
    'DATABASE_URL ausente, ACADEMY_LOCAL_DEMO activo, NEON_AUTH_BASE_URL inválida, NEON_AUTH_COOKIE_SECRET inválida',
  ]]);
});

test('el modo de ensayo requiere bandera y loopback tanto en el servidor como en la base de datos', () => {
  const env = { ACADEMY_LOCAL_DEMO: '1', DATABASE_URL: 'postgresql://127.0.0.1:6543/academy' };
  assert.equal(isLocalDemoRequest(eventOf('/acceso'), env), true);
  assert.equal(isLocalDemoRequest(eventOf('/acceso', { address: '192.0.2.5' }), env), false);
  assert.equal(isLocalDemoRequest(eventOf('/acceso', { base: 'http://academy.example' }), env), false);
  assert.equal(isLocalDemoRequest(eventOf('/acceso'), { ...env, VERCEL: '1' }), false);
  assert.equal(isLocalDemoRequest(eventOf('/acceso'), { ...env, ACADEMY_LOCAL_DEMO: '0' }), false);
  assert.equal(isLocalDemoRequest(eventOf('/acceso'), { ...env, DATABASE_URL: 'postgresql://academy.example/academy' }), false);
  assert.equal(isLocalDemoRequest(eventOf('/acceso'), { ...env, DATABASE_URL: 'postgresql://127.0.0.1/academy?host=academy.example' }), false);
});

test('el ensayo local prueba entrada, alta, duplicado, rotación de rol y cierre', async () => {
  const env = { ACADEMY_LOCAL_DEMO: '1', DATABASE_URL: 'postgresql://127.0.0.1:6543/academy' };
  const event = eventOf('/acceso');
  const auth = createLocalAuth(event, db, env);
  const foreign = createLocalAuth(eventOf('/acceso', { origin: 'https://demo.example' }), db, env);
  await assert.rejects(foreign.signInLocal(admin), status(403));
  await assert.rejects(auth.signInLocal('fantasma'), status(404));
  await auth.signInLocal(admin);
  assert.equal((await auth.getUser()).role, 'admin');
  assert.equal([...event.cookieOptions.values()][0].httpOnly, true);
  await auth.signOut();
  assert.equal(await auth.getUser(), null);

  const account = { email: 'local@480academy.example', name: 'Cuenta local', password: randomBytes(16).toString('hex') };
  await auth.signUp(account);
  const user = await auth.getUser();
  assert.equal(user.role, 'student');
  await assert.rejects(auth.signUp({ ...account, email: account.email.toUpperCase() }), status(409));
  await academy.setRole(admin, user.id, 'teacher');
  assert.equal((await auth.getUser()).role, 'teacher');
  const oldCookies = new Map(event.browserCookies);
  await auth.signOut();
  assert.equal(await createLocalAuth(eventOf('/acceso', { browserCookies: oldCookies }), db, env).getUser(), null);
  await assert.rejects(auth.signIn({ ...account, password: randomBytes(16).toString('hex') }), status(401));
  await auth.signIn(account);
  assert.equal((await auth.getUser()).id, user.id);
});

test('el acceso convierte los dos alias de ensayo y exige la contraseña de Neon', async (t) => {
  const origin = 'https://480academy.example';
  const upstream = 'https://auth.480academy.example/auth';
  const password = randomBytes(16).toString('hex');
  const emails = [];
  t.mock.method(globalThis, 'fetch', async (resource, init) => {
    const request = new Request(resource, init);
    assert.equal(request.url, upstream + '/sign-in/email');
    const fields = await request.json();
    assert.equal(fields.password, password);
    emails.push(fields.email);
    return Response.json({ code: 'INVALID_EMAIL_OR_PASSWORD' }, { status: 401 });
  });
  const auth = createNeonAuth(eventOf('/acceso', { base: origin }), academy, {
    NEON_AUTH_BASE_URL: upstream, NEON_AUTH_COOKIE_SECRET: randomBytes(32).toString('hex'),
  });

  await assert.rejects(auth.signIn({ email: ' Admin ', password }), status(401));
  await assert.rejects(auth.signIn({ email: 'docente', password }), status(401));
  await assert.rejects(auth.signIn({ email: 'docente-dos', password }), status(400));
  await assert.rejects(auth.signUp({ email: 'admin', name: 'Cuenta de ensayo', password }), status(400));
  assert.deepEqual(emails, ['admin@480academy.example', 'docente@480academy.example']);
});

test('el puente de Neon valida sesión por SDK y la API expone solo el perfil público', async (t) => {
  const upstream = 'https://auth.480academy.example/auth';
  const origin = 'https://480academy.example';
  const providerUser = { id: randomUUID(), name: 'Cuenta Neon sintética', email: 'neon@480academy.example' };
  const token = randomBytes(16).toString('hex');
  const paths = [];
  t.mock.method(globalThis, 'fetch', async (resource, init) => {
    const request = new Request(resource, init);
    const url = new URL(request.url);
    assert.equal(url.origin, new URL(upstream).origin);
    assert.equal(request.headers.get('origin'), origin);
    paths.push(url.pathname);
    if (url.pathname.endsWith('/sign-in/email')) {
      return Response.json({ user: providerUser, token }, {
        headers: { 'set-cookie': NEON_AUTH_SESSION_COOKIE_NAME + '=' + token + '; Path=/; HttpOnly; Secure; SameSite=Strict' },
      });
    }
    return Response.json({ user: providerUser, session: { id: randomUUID(), token } });
  });

  const env = { NEON_AUTH_BASE_URL: upstream, NEON_AUTH_COOKIE_SECRET: randomBytes(32).toString('hex') };
  const login = eventOf('/acceso', { base: origin });
  await createNeonAuth(login, academy, env).signIn({ email: providerUser.email, password: randomBytes(16).toString('hex') });
  const browser = eventOf('/api/auth/get-session', { method: 'GET', base: origin,
    cookie: NEON_AUTH_SESSION_COOKIE_NAME + '=' + token });
  browser.locals.auth = createNeonAuth(browser, academy, env);
  const response = await handleAuthEndpoint(browser);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const { user } = await response.json();
  assert.deepEqual(Object.keys(user).sort(), profileFields);
  assert.equal(user.role, 'student');
  assert.equal(user.name, providerUser.name);
  assert.ok(paths.includes('/auth/sign-in/email'));
  assert.ok(paths.includes('/auth/get-session'));
});
