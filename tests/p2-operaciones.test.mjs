import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { AcademiaError, createAcademia } from '../src/lib/server/academia.mjs';
import { generateCourseReports } from '../src/lib/server/analitica.mjs';
import {
  clearExpiredArchives, decryptArchive, finishAccountPurge, getAccountArchive,
  previewAccountPurge, restoreAccounts, startAccountPurge,
} from '../src/lib/server/bajas-p2.mjs';
import { issueCertificate, requestCertificateMint } from '../src/lib/server/certificados.mjs';
import { editMessage, publishThread, replyToThread } from '../src/lib/server/foro.mjs';
import { askModel, setAiModel } from '../src/lib/server/ia-p2.mjs';
import { migrateDatabase, migrateLocalAuth } from '../src/lib/server/migrations.mjs';
import { getAnalyticsSubject, recordCourseObservation } from '../src/lib/server/observaciones.mjs';
import { seedDemo } from '../src/lib/server/seed.mjs';
import { processForumQueue, processReportQueue, saveForumSchedule, saveReportSchedule } from '../src/lib/server/tareas-p2.mjs';

const actor = { id: 'admin-demo', email: 'admin@480academy.example', emailVerified: true };
const anotherAdmin = 'docente-dos';
const peer = 'alumna-demo';
const course = 'pintura';
const status = (value) => (failure) => failure instanceof AcademiaError && failure.status === value;
const archiveEnvironment = {
  P2_BACKUP_NAMESPACE: 'operaciones-p2-fixture',
  P2_BACKUP_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
};
let db;
let academia;

before(async () => {
  db = new PGlite();
  await migrateDatabase(db);
  await migrateLocalAuth(db);
  await seedDemo(db, { local: true });
  academia = createAcademia(db);
  await academia.setRole(actor.id, anotherAdmin, 'admin');
});

after(async () => db?.close());

test('la prueba administrativa muestra el estado HTTP sin divulgar la respuesta del proveedor', async () => {
  const configuration = { provider: 'ensayo', model: 'modelo' };
  const env = {
    P2_AI_TEST_KEY: 'fixture',
    P2_AI_PROVIDERS: JSON.stringify([{
      id: configuration.provider, endpoint: 'https://modelo.example/v1/chat/completions',
      secretRef: 'P2_AI_TEST_KEY', models: [configuration.model],
    }]),
  };
  const transport = async () => new Response('Contenido interno del proveedor', { status: 429 });
  const run = (diagnose) => askModel(configuration, 'Prueba', { test: true }, { env, transport, diagnose });
  await assert.rejects(run(true), { status: 502, message: 'El proveedor respondió con HTTP 429. Revisa la cuota y los límites del proyecto.' });
  await assert.rejects(run(false), { status: 502, message: 'El proveedor de IA no devolvió una respuesta utilizable.' });
});

function forumAction(user, write, fields, courseId = course) {
  return academia.withCourseAccess(user, courseId, 'read', (tx, scope) => write(tx, scope, user, fields));
}

function previewArchive(archive) {
  return db.transaction((tx) => restoreAccounts(tx, actor.id, archive, { preview: true, env: archiveEnvironment }));
}

function applyArchive(archive) {
  return db.transaction((tx) => restoreAccounts(tx, actor.id, archive, { env: archiveEnvironment }));
}

async function selectedUser(email = 'baja-operaciones@480academy.example') {
  const identity = { id: randomUUID(), name: 'Cuenta de operaciones sintética', email };
  const { id } = await academia.provision(identity);
  return { id, identity };
}

test('la baja reintentable protege la copia, elimina datos propios y restaura la misma copia', async () => {
  const { id, identity } = await selectedUser();
  await academia.setReadGrant(actor.id, id, course, true);
  await academia.setReadGrant(actor.id, peer, course, true);
  const root = await forumAction(id, publishThread, {
    requestId: randomUUID(), title: 'Hilo del titular', body: 'Texto inicial del titular',
  });
  await forumAction(id, editMessage, {
    threadId: root, revision: 0, title: 'Hilo editado del titular', body: 'Texto final del titular',
  });
  const ownReply = await forumAction(id, replyToThread, {
    requestId: randomUUID(), threadId: root, body: 'Respuesta del titular',
  });
  const peerReply = await forumAction(peer, replyToThread, {
    requestId: randomUUID(), threadId: root, replyId: ownReply, body: 'Respuesta de otra persona',
  });
  const { certificate, mintRequestedAt, subject } = await db.transaction(async (tx) => {
    const attemptId = randomUUID();
    await tx.query(`
      INSERT INTO academy.assessment_attempts
        (id, user_id, course_id, kind, version_id, request_id, attempt_number, answers, score_bps, passed)
      VALUES ($1,$2,$3,'final','pintura-final-demo',$4,1,'[0]'::jsonb,9300,true)`,
    [attemptId, id, course, randomUUID()]);
    const certificate = await issueCertificate(tx, { userId: id, courseId: course, attemptId });
    const mintRequestedAt = await requestCertificateMint(tx, id, certificate.token);
    await recordCourseObservation(tx, id, course);
    const subject = await getAnalyticsSubject(tx, id);
    const model = randomUUID();
    await tx.query(`
      INSERT INTO academy.learning_model_versions (id, course_id, number, cutoff, artifact, statistics)
      VALUES ($1,$2,1,now(),'{}','{}')`, [model, course]);
    await tx.query(`
      INSERT INTO academy.learning_reports (subject_id, course_id, cutoff, model_version_id, summary)
      VALUES ($1,$2,now(),$3,'{"fixture":true}')`, [subject, course, model]);
    await tx.query(`
      INSERT INTO academy.local_sessions (token_hash, user_id, expires_at)
      VALUES ($1,$2,now() + interval '1 hour')`, [randomBytes(32).toString('hex'), id]);
    return { certificate, mintRequestedAt, subject };
  });
  const queryEvents = () => db.query(`
    SELECT course_id, kind, event_key, origin, payload
    FROM academy.learning_events WHERE subject_id = $1 ORDER BY course_id, kind, event_key, origin`, [subject]);
  const captured = (await queryEvents()).rows;
  assert.ok(captured.length >= 3);

  await assert.rejects(db.transaction((tx) => previewAccountPurge(tx, peer, [id])), status(403));
  await assert.rejects(db.transaction((tx) => previewAccountPurge(tx, actor.id, [actor.id])), status(403));
  const preview = await db.transaction((tx) => previewAccountPurge(tx, actor.id, [id, id]));
  assert.equal(preview.targets.length, 1);
  assert.deepEqual(preview.counts, { attempts: 1, certificates: 1, forum: 2, events: captured.length });

  const start = (requester) => db.transaction((tx) => startAccountPurge(tx, requester, { userIds: [id], backup: true }, {
    env: archiveEnvironment, verifyNeon() {}, verifyMail() {},
  }));
  await assert.rejects(start({ ...actor, emailVerified: false }), status(403));
  assert.ok(await academia.getUser(id));
  const jobId = await start(actor);
  assert.equal(await academia.getUser(id), null);
  await assert.rejects(academia.provision(identity), status(401));
  const archive = await db.transaction((tx) => getAccountArchive(tx, actor.id, jobId));
  await assert.rejects(db.transaction((tx) => getAccountArchive(tx, anotherAdmin, jobId)), status(404));
  assert.doesNotMatch(archive, /Cuenta de operaciones|Texto final del titular|baja-operaciones/u);
  const snapshot = decryptArchive(archive, archiveEnvironment);
  assert.equal(snapshot.users[0].id, id);
  assert.equal(Object.hasOwn(snapshot.users[0], 'auth_subject'), false);
  assert.equal(Object.hasOwn(snapshot, 'local_sessions'), false);
  assert.equal(snapshot.forum_replies.some(({ id: replyId }) => replyId === peerReply), false);

  let mails = 0;
  let providerDeletes = 0;
  const transport = {
    async sendMail(message) {
      assert.deepEqual(message, { id: jobId, email: actor.email, targets: 1 });
      mails += 1;
      if (mails === 1) throw new AcademiaError(502, 'Envío de prueba pendiente.');
    },
    async removeIdentities(subjects) {
      assert.deepEqual(subjects, [identity.id]);
      providerDeletes += 1;
      if (providerDeletes === 1) throw new AcademiaError(502, 'Baja de prueba pendiente.');
    },
  };
  assert.equal(await finishAccountPurge(db, actor, jobId, transport), false);
  assert.equal(providerDeletes, 0);
  await db.query("UPDATE academy.account_purge_jobs SET archive_until = now() - interval '1 second' WHERE id = $1", [jobId]);
  await clearExpiredArchives(db);
  assert.equal(await finishAccountPurge(db, actor, jobId, transport), false);
  assert.equal(await finishAccountPurge(db, actor, jobId, transport), true);
  assert.equal(await finishAccountPurge(db, actor, jobId, transport), true);
  assert.deepEqual([mails, providerDeletes], [2, 2]);

  const { rows: [job] } = await db.query('SELECT state, target_ids FROM academy.account_purge_jobs WHERE id = $1', [jobId]);
  assert.deepEqual(job, { state: 'complete', target_ids: [] });
  const { rows: [deleted] } = await db.query(`SELECT
    NOT EXISTS (SELECT 1 FROM academy.users WHERE id = $1) AS profile,
    NOT EXISTS (SELECT 1 FROM academy.analytics_subjects WHERE user_id = $1) AS subject,
    NOT EXISTS (SELECT 1 FROM academy.local_sessions WHERE user_id = $1) AS sessions,
    NOT EXISTS (SELECT 1 FROM academy.forum_replies WHERE user_id = $1) AS replies`, [id]);
  assert.deepEqual(deleted, { profile: true, subject: true, sessions: true, replies: true });
  assert.deepEqual((await queryEvents()).rows, []);
  assert.equal(await academia.verifyCertificate(certificate.token), null);
  await assert.rejects(academia.provision(identity), status(401));
  const { rows: [thread] } = await db.query('SELECT user_id, continued, body FROM academy.forum_posts WHERE id = $1', [root]);
  assert.equal(thread.user_id, null);
  assert.equal(thread.continued, true);
  assert.doesNotMatch(thread.body, /Texto final del titular/u);
  const survivingReply = () => db.query('SELECT thread_id, user_id, body FROM academy.forum_replies WHERE id = $1', [peerReply]);
  assert.deepEqual((await survivingReply()).rows, [{ thread_id: root, user_id: peer, body: 'Respuesta de otra persona' }]);

  const envelope = JSON.parse(archive);
  const damaged = JSON.stringify({ ...envelope, data: Buffer.from('archivo dañado').toString('base64') });
  await assert.rejects(previewArchive(damaged), status(400));
  assert.deepEqual(await previewArchive(archive), { users: 1, events: captured.length, certificates: 1 });
  assert.equal(await academia.getUser(id), null);
  assert.equal(await academia.verifyCertificate(certificate.token), null);
  await academia.registerEmail(identity.email, async () => ({
    identity: { ...identity, id: randomUUID() }, verified: false,
  }));
  await assert.rejects(previewArchive(archive), status(409));
  await db.query('DELETE FROM academy.email_signup_reservations WHERE email = $1', [identity.email]);
  await db.query("UPDATE academy.account_purge_jobs SET archive_until = now() - interval '1 second' WHERE id = $1", [jobId]);
  await clearExpiredArchives(db);
  await assert.rejects(db.transaction((tx) => getAccountArchive(tx, actor.id, jobId)), status(404));

  assert.deepEqual(await applyArchive(archive), { users: 1, events: captured.length, certificates: 1 });
  assert.equal((await academia.getUser(id)).id, id);
  const { rows: [restored] } = await db.query(`
    SELECT c.mint_requested_at, u.auth_subject FROM academy.certificates c
    JOIN academy.users u ON u.id = c.user_id WHERE c.public_token = $1`, [certificate.token]);
  assert.equal(new Date(restored.mint_requested_at).toISOString(), mintRequestedAt);
  assert.equal(restored.auth_subject, null);
  assert.deepEqual(await academia.verifyCertificate(certificate.token), certificate);
  assert.deepEqual((await queryEvents()).rows, captured);
  assert.deepEqual((await survivingReply()).rows, [{ thread_id: root, user_id: peer, body: 'Respuesta de otra persona' }]);
  const recovered = (await academia.getForum(id, course)).posts.find(({ id: threadId }) => threadId === root);
  assert.equal(recovered.body, 'Texto final del titular');
  await assert.rejects(applyArchive(archive), status(409));
});

test('una baja pendiente conserva a la persona autorizada para terminarla', async () => {
  const { id, identity } = await selectedUser('baja-gestion@480academy.example');
  const options = { verifyNeon() {} };
  const jobId = await db.transaction((tx) => startAccountPurge(tx, { id: anotherAdmin }, { userIds: [id] }, options));
  await assert.rejects(db.transaction((tx) => startAccountPurge(
    tx, actor, { userIds: [anotherAdmin] }, options,
  )), status(409));
  assert.equal((await academia.getUser(anotherAdmin)).role, 'admin');
  assert.equal(await finishAccountPurge(db, { id: anotherAdmin }, jobId, {
    async removeIdentities(subjects) { assert.deepEqual(subjects, [identity.id]); },
  }), true);
  const { rows } = await db.query('SELECT id FROM academy.users WHERE id = $1', [id]);
  assert.deepEqual(rows, []);
});

test('la periodicidad del informe se habilita con modelo y emite un solo aviso por corte', async (t) => {
  const teacher = 'docente-demo';
  const reportCourse = 'mecanica';
  const provider = 'informes-fixture';
  const model = 'fixture-model';
  const secretRef = 'P2_AI_INFORMES_FIXTURE_KEY';
  process.env[secretRef] = randomBytes(32).toString('hex');
  process.env.P2_AI_PROVIDERS = JSON.stringify([{
    id: provider, endpoint: 'https://fixture.480academy.example/llm', secretRef, models: [model],
  }]);
  t.after(() => {
    delete process.env[secretRef];
    delete process.env.P2_AI_PROVIDERS;
  });
  const enable = () => academia.withCourseAccess(teacher, reportCourse, 'edit',
    (tx) => saveReportSchedule(tx, reportCourse, teacher, { enabled: true, weeks: 2 }));
  await assert.rejects(enable(), status(409));
  await db.transaction((tx) => setAiModel(tx, reportCourse, { provider, model, purpose: 'patterns' }));
  await enable();
  await db.query(`UPDATE academy.course_report_settings SET next_run_at = now() - interval '1 minute'
    WHERE course_id = $1 AND teacher_id = $2`, [reportCourse, teacher]);
  assert.equal(await processReportQueue(db, generateCourseReports, { courseId: reportCourse }), 1);
  assert.equal(await processReportQueue(db, generateCourseReports, { courseId: reportCourse }), 0);
  const { rows: [notice] } = await db.query(`SELECT count(*)::integer AS count FROM academy.course_report_notices
    WHERE course_id = $1 AND teacher_id = $2`, [reportCourse, teacher]);
  assert.equal(notice.count, 1);
  await db.transaction((tx) => setAiModel(tx, reportCourse, { purpose: 'patterns' }));
  const { rows: [settings] } = await db.query(`SELECT enabled, weeks, next_run_at FROM academy.course_report_settings
    WHERE course_id = $1 AND teacher_id = $2`, [reportCourse, teacher]);
  assert.deepEqual(settings, { enabled: false, weeks: 2, next_run_at: null });
});

test('la cola del foro exige asignación, omite texto privado y revalida el modelo', async (t) => {
  const teacher = 'docente-demo';
  const forumCourse = 'mecanica';
  const provider = 'operaciones-fixture';
  const model = 'fixture-model';
  const environmentReference = 'P2_AI_OPERACIONES_FIXTURE_KEY';
  process.env[environmentReference] = randomBytes(32).toString('hex');
  process.env.P2_AI_PROVIDERS = JSON.stringify([{
    id: provider, endpoint: 'https://fixture.480academy.example/llm', secretRef: environmentReference, models: [model],
  }]);
  t.after(() => {
    delete process.env[environmentReference];
    delete process.env.P2_AI_PROVIDERS;
  });
  const enable = (user) => academia.withCourseAccess(user, forumCourse, 'edit', (tx) =>
    saveForumSchedule(tx, forumCourse, { enabled: true, minutes: 15 }));
  await assert.rejects(enable(actor.id), status(403));
  await assert.rejects(enable(teacher), status(409));
  await db.transaction((tx) => setAiModel(tx, forumCourse, { provider, model, purpose: 'forum' }));
  await enable(teacher);
  await academia.setReadGrant(actor.id, peer, forumCourse, true);
  const privateThread = await forumAction(peer, publishThread, {
    requestId: randomUUID(), title: 'Consulta privada', body: 'Mi correo es privado@example.test.',
  }, forumCourse);
  await db.query("UPDATE academy.forum_posts SET created_at = now() - interval '1 hour' WHERE id = ANY($1::text[])",
    [[privateThread]]);
  const noTransmission = async () => assert.fail('El texto privado no debe salir de la plataforma.');
  assert.equal(await processForumQueue(db, { courseId: forumCourse, actorId: teacher, ask: noTransmission }), 0);
  const { rows: privateAlerts } = await db.query(
    'SELECT alert FROM academy.forum_ai_operations WHERE thread_id = $1 AND alert IS NOT NULL', [privateThread],
  );
  assert.ok(privateAlerts.length > 0);

  const publicThread = await forumAction(peer, publishThread, {
    requestId: randomUUID(), title: 'Duda sobre una técnica', body: '¿Cómo se aplica esta técnica de observación?',
  }, forumCourse);
  await db.query("UPDATE academy.forum_posts SET created_at = now() - interval '1 hour' WHERE id = $1", [publicThread]);
  let calls = 0;
  const ask = async (configuration, _prompt, request) => {
    assert.equal(configuration.model, model);
    assert.doesNotMatch(JSON.stringify(request), /privado@example\.test/u);
    calls += 1;
    await db.transaction((tx) => setAiModel(tx, forumCourse, { purpose: 'forum' }));
    return { flag: false, answer: 'Una respuesta de prueba.' };
  };
  assert.equal(await processForumQueue(db, { courseId: forumCourse, actorId: peer, ask }), 0);
  assert.equal(calls, 0);
  assert.equal(await processForumQueue(db, { courseId: forumCourse, actorId: teacher, ask }), 0);
  assert.equal(calls, 1);
  const { rows } = await db.query(`
    SELECT id FROM academy.forum_replies WHERE thread_id = ANY($1::text[]) AND ai_generated`,
  [[publicThread, privateThread]]);
  assert.deepEqual(rows, []);
});
