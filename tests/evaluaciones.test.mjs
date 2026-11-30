import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createAcademia } from '../src/lib/server/academia.mjs';
import { saveSeen } from '../src/lib/server/actividad.mjs';
import {
  approveBankQuestion, createQuestionBank, createQuestionCue, questionEditor, saveBankQuestion, saveGeneratedBankQuestions,
} from '../src/lib/server/bancos-preguntas.mjs';
import { listCertificates, requestCertificateMint } from '../src/lib/server/certificados.mjs';
import {
  getAssessmentEditor, getAssessmentPage, getAssessmentProgress, saveAssessment, saveLearningSettings, seedDemoAssessments,
  solicitarCertificado, submitAssessment,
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

const configure = (courseId, input) => academy.withCourseAccess(teacher, courseId, 'edit',
  (tx) => saveLearningSettings(tx, courseId, {
    revision: 0, initialEnabled: false, initialDifficulty: 1, finalDifficulty: 5,
    finalAttempts: 3, minimumScore: 70, comparable: false, ...input,
  }));

const requestCertificate = (userId, courseId) => academy.withCourseAccess(userId, courseId, 'read',
  (tx) => solicitarCertificado(tx, userId, courseId));

test('el banco del curso mezcla preguntas manuales y generadas, y la nota se valida sobre su mejor intento', async () => {
  const learner = await newLearner(mechanics);
  await assert.rejects(configure(mechanics, { finalDifficulty: 1, certificateRule: 'final' }), status(400));

  const topic = 'Movimiento';
  const bank = await academy.withCourseAccess(teacher, mechanics, 'edit', async (tx, course) => {
    const id = await createQuestionBank(tx, course, 'Comprensión del curso', 'assessments');
    await saveBankQuestion(tx, course, {
      bankId: id, prompt: 'Indica el movimiento', options: ['Giro', 'Color'],
      correct: 1, difficulty: 1, competency: topic,
    });
    await assert.rejects(createQuestionCue(tx, course, { bankId: id, videoId: 'diferencial', atSeconds: 10 }), status(400));
    return id;
  });
  const generate = (requestId, questions) => academy.withCourseAccess(teacher, mechanics, 'edit',
    (tx, course) => saveGeneratedBankQuestions(tx, course, bank, requestId, questions));
  await assert.rejects(generate(randomUUID(), [{ prompt: 'Sin opciones' }]), status(502));
  const requestId = randomUUID();
  assert.equal(await generate(requestId, [{
    prompt: 'Identifica el eje', options: ['Color', 'Rotación'], correct: 1, difficulty: 4, competency: topic,
  }]), 1);
  assert.equal(await generate(requestId, []), 1);
  const editor = await academy.withCourseAccess(teacher, mechanics, 'edit', questionEditor);
  const generated = editor.questions.find(({ prompt }) => prompt === 'Identifica el eje');
  assert.deepEqual({ origin: generated.origin, reviewed: generated.reviewed }, { origin: 'ai', reviewed: false });
  assert.ok(!(await readEditor(teacher, mechanics)).poolDifficulties.includes(4));
  await academy.withCourseAccess(teacher, mechanics, 'edit',
    (tx, course) => approveBankQuestion(tx, course, generated.id, generated.version));

  await configure(mechanics, { initialEnabled: true, certificateRule: 'final', comparable: true });
  const page = await readPage(learner, mechanics);
  assert.deepEqual(page.tests.initial.questions.map(({ prompt }) => prompt), ['Indica el movimiento']);
  assert.ok(page.tests.final.questions.length >= 3);
  assert.equal(page.tests.final.questions.filter(({ prompt }) => prompt === 'Identifica el eje').length, 1);
  const finalQuestions = (await readEditor(teacher, mechanics)).tests.final.questions;
  const correctAnswers = finalQuestions.map(({ correct }) => correct);
  const wrongAnswers = finalQuestions.map(({ correct, options }) => (correct + 1) % options.length);
  const submit = (kind, answers) => send(learner, { kind, versionId: page.tests[kind].id, requestId: randomUUID(), answers }, mechanics);
  await submit('initial', [1]);
  await submit('final', wrongAnswers);
  await assert.rejects(requestCertificate(learner, mechanics), status(409));
  await submit('final', correctAnswers);
  await submit('final', wrongAnswers);
  await assert.rejects(submit('final', correctAnswers), status(409));

  const current = await readPage(learner, mechanics);
  assert.equal(current.progress.improvement, 0);
  assert.equal(current.progress.final.bestScore, 100);
  assert.equal(await academy.withProfileAccess(learner, async (tx) => (await listCertificates(tx, learner)).length), 0);
  await Promise.all([requestCertificate(learner, mechanics), requestCertificate(learner, mechanics)]);
  const [certificate] = await academy.withProfileAccess(learner, (tx) => listCertificates(tx, learner));
  await assert.rejects(academy.withProfileAccess(teacher,
    (tx) => requestCertificateMint(tx, teacher, certificate.token)), status(404));
  const mint = () => academy.withProfileAccess(learner, (tx) => requestCertificateMint(tx, learner, certificate.token));
  assert.equal(await mint(), await mint());
});

test('el inicial del temario se cierra al terminar cualquier tema y la constancia por vídeos comprueba todos', async () => {
  const learner = await newLearner(painting);
  await configure(painting, { initialEnabled: true, initialDifficulty: 3, certificateRule: 'videos' });
  const page = await readPage(learner, painting);
  assert.equal(page.learning.initial.status, 'available');

  const seen = (videoId, revision, value = true) => academy.withVideoAccess(learner, painting, videoId,
    (tx) => saveSeen(tx, learner, videoId, { seen: value, revision }));
  await seen('pinceladas', 0);
  assert.equal((await readPage(learner)).learning.initial.status, 'available');
  await seen('comparacion', 0);
  await seen('comparacion', 1, false);
  const closed = await readPage(learner);
  assert.equal(closed.learning.initial.status, 'closed');
  assert.equal(closed.tests.initial, null);
  await assert.rejects(send(learner, {
    kind: 'initial', versionId: page.tests.initial.id, requestId: page.tests.initial.requestId,
    answers: page.tests.initial.questions.map(() => 0),
  }), status(409));

  await seen('comparacion', 2);
  await assert.rejects(requestCertificate(learner, painting), status(409));
  await seen('formas', 0);
  await requestCertificate(learner, painting);
  const { rows: [certificate] } = await db.query(
    'SELECT source, attempt_id FROM academy.certificates WHERE user_id = $1 AND course_id = $2', [learner, painting]);
  assert.deepEqual(certificate, { source: 'videos', attempt_id: null });
});
