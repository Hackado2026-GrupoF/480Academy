import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createAcademia } from '../src/lib/server/academia.mjs';
import {
  getAssessmentEditor, getAssessmentPage, getAssessmentProgress, saveAssessment, seedDemoAssessments, submitAssessment,
} from '../src/lib/server/evaluaciones.mjs';
import { migrateDatabase } from '../src/lib/server/migrations.mjs';
import { seedDemo } from '../src/lib/server/seed.mjs';

const admin = 'admin-demo';
const teacher = 'docente-demo';
const painting = 'pintura';
const mechanics = 'mecanica';
const status = (expected) => (cause) => cause.status === expected;
let db;
let academy;

before(async () => {
  db = await PGlite.create();
  await migrateDatabase(db);
  await seedDemo(db, { local: true });
  await db.transaction(seedDemoAssessments);
  await db.transaction(seedDemoAssessments);
  academy = createAcademia(db);
});
after(async () => db?.close());

async function newLearner(courseId) {
  const id = randomUUID();
  const user = await academy.provision({ id, name: 'Estudiante Demo', email: `${id}@480academy.example` });
  if (courseId) await academy.setReadGrant(admin, user.id, courseId, true);
  return user.id;
}

function readPage(userId, courseId = painting) {
  return academy.withCourseAccess(userId, courseId, 'read', (tx, course) => getAssessmentPage(tx, course, userId));
}

function readEditor(userId, courseId = painting) {
  return academy.withCourseAccess(userId, courseId, 'edit', getAssessmentEditor);
}

function save(userId, courseId, input) {
  return academy.withCourseAccess(userId, courseId, 'edit', (tx) => saveAssessment(tx, courseId, input));
}

function send(userId, input, courseId = painting) {
  return academy.withCourseAccess(userId, courseId, 'read', (tx) => submitAssessment(tx, userId, courseId, input));
}

test('las rutas revalidan el permiso por curso y el cuestionario del alumno solo contiene opciones y enunciados', async () => {
  const learner = await newLearner();
  await assert.rejects(readPage(learner), status(403));
  await assert.rejects(readEditor(admin), status(403));
  await assert.rejects(save(admin, painting, {
    kind: 'final', versionId: 'pintura-final-demo', threshold: 0, questions: [],
  }), status(403));

  const editor = await readEditor(teacher);
  assert.equal(editor.tests.final.threshold, 70);
  assert.equal(editor.tests.final.questions[0].correct, 0);
  await academy.setReadGrant(admin, learner, painting, true);
  await assert.rejects(readEditor(learner), status(403));
  const page = await readPage(learner);
  assert.equal(page.progress.initial, null);
  assert.equal(page.progress.final.bestScore, null);
  assert.deepEqual(Object.keys(page.tests.final.questions[0]).sort(), ['options', 'prompt']);

  await academy.setReadGrant(admin, learner, painting, false);
  await assert.rejects(send(learner, {
    kind: 'final', versionId: page.tests.final.id, requestId: page.tests.final.requestId, answers: [0, 1, 2, 0],
  }), status(403));
});

test('el final es independiente de ver vídeos y el límite de dos resiste reenvíos e intentos simultáneos', async () => {
  const learner = await newLearner(painting);
  const { tests: { final } } = await readPage(learner);
  const first = { kind: 'final', versionId: final.id, requestId: final.requestId, answers: [1, 0, 0, 1] };
  await assert.rejects(send(learner, { ...first, answers: [0, 1, 2] }), status(400));
  const [attempt, replay] = await Promise.all([send(learner, first), send(learner, first)]);
  assert.deepEqual(attempt, replay);
  assert.equal(attempt.number, 1);
  assert.equal(attempt.score, 0);
  assert.equal(attempt.passed, false);
  await assert.rejects(send(learner, { ...first, answers: [0, 1, 2, 0] }), status(409));

  const second = { ...first, requestId: randomUUID(), answers: [0, 1, 2, 0] };
  const outcomes = await Promise.allSettled([
    send(learner, second), send(learner, { ...second, requestId: randomUUID() }),
  ]);
  const [accepted] = outcomes.filter(({ status }) => status === 'fulfilled');
  const [denied] = outcomes.filter(({ status }) => status === 'rejected');
  assert.equal(accepted.value.number, 2);
  assert.equal(accepted.value.score, 100);
  assert.equal(accepted.value.passed, true);
  assert.equal(denied.reason.status, 409);

  const { progress } = await readPage(learner);
  assert.equal(progress.initial, null);
  assert.equal(progress.final.bestScore, 100);
  assert.equal(progress.final.remaining, 0);
  assert.equal(progress.final.passed, true);
  assert.equal(progress.improvement, null);
  const { rows: [videos] } = await db.query(
    'SELECT count(*)::integer AS count FROM academy.video_progress WHERE user_id = $1', [learner]);
  assert.equal(videos.count, 0);
  const { rows: [certificate] } = await db.query(
    'SELECT count(*)::integer AS count FROM academy.certificates WHERE user_id = $1 AND course_id = $2', [learner, painting]);
  assert.equal(certificate.count, 1);
});

test('una edición conserva la versión, las notas y el umbral de los intentos ya enviados', async () => {
  const learner = await newLearner(mechanics);
  const questions = [
    { prompt: 'Primera observación', options: ['Vista inicial', 'Vista secundaria'], correct: 0 },
    { prompt: 'Segunda observación', options: ['Vista inicial', 'Vista secundaria'], correct: 0 },
  ];
  const initialId = await save(teacher, mechanics, { kind: 'initial', versionId: '', questions });
  const versionId = await save(teacher, mechanics, { kind: 'final', versionId: '', threshold: 50, questions });
  await assert.rejects(save(teacher, mechanics, { kind: 'final', versionId: '', threshold: 50, questions }), status(409));
  const first = { kind: 'final', versionId, requestId: randomUUID(), answers: [0, 1] };
  await send(learner, { kind: 'initial', versionId: initialId, requestId: randomUUID(), answers: [1, 1] }, mechanics);
  const firstResult = await send(learner, first, mechanics);
  assert.equal(firstResult.passed, true);
  assert.equal((await readPage(learner, mechanics)).progress.improvement, 50);

  const nextVersion = await save(teacher, mechanics, {
    kind: 'final', versionId, threshold: 90,
    questions: [{ prompt: 'Otra observación', options: ['Primera', 'Segunda'], correct: 1 }],
  });
  assert.deepEqual(await send(learner, first, mechanics), firstResult);
  await assert.rejects(send(learner, { ...first, requestId: randomUUID() }, mechanics), status(409));
  const second = await send(learner, {
    kind: 'final', versionId: nextVersion, requestId: randomUUID(), answers: [1],
  }, mechanics);
  assert.equal(second.threshold, 90);
  assert.equal(second.score, 100);
  assert.equal(second.passed, true);
  const retired = await save(teacher, mechanics, { kind: 'final', versionId: nextVersion, threshold: 90, questions: [] });
  assert.notEqual(retired, nextVersion);
  const { progress, tests } = await readPage(learner, mechanics);
  assert.equal(tests.final, null);
  assert.equal(progress.final.bestScore, 100);
  assert.equal(progress.final.attempts[0].threshold, 50);
  assert.equal(progress.final.attempts[0].versionId, versionId);
  assert.equal(progress.final.attempts[1].versionId, nextVersion);
  assert.equal(progress.improvement, null);
  const { rows: [certificate] } = await db.query(
    'SELECT count(*)::integer AS count FROM academy.certificates WHERE user_id = $1 AND course_id = $2', [learner, mechanics]);
  assert.equal(certificate.count, 1);
});

test('el intento y su certificado se revierten juntos si falla la transacción', async () => {
  const learner = await newLearner(painting);
  const { tests: { final } } = await readPage(learner);
  await assert.rejects(academy.withCourseAccess(learner, painting, 'read', async (tx) => {
    await submitAssessment(tx, learner, painting, {
      kind: 'final', versionId: final.id, requestId: final.requestId, answers: [0, 1, 2, 0],
    });
    throw new Error('Fallo de transacción simulado');
  }), /Fallo de transacción simulado/);
  const { final: progress } = await db.transaction((tx) => getAssessmentProgress(tx, learner, painting));
  assert.equal(progress.attempts.length, 0);
  const { rows: [certificate] } = await db.query(
    'SELECT count(*)::integer AS count FROM academy.certificates WHERE user_id = $1 AND course_id = $2', [learner, painting]);
  assert.equal(certificate.count, 0);
});
