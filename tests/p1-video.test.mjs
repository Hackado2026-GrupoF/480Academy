import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { crearObservacion } from '../src/lib/components/reproductor/observacion.mjs';
import { preguntaAlAvanzar } from '../src/lib/components/reproductor/reproduccion.mjs';
import { answerQuestion, saveProgress, saveSeen } from '../src/lib/server/actividad.mjs';
import { createAcademia } from '../src/lib/server/academia.mjs';
import {
  archiveBankQuestion, createQuestionBank, createQuestionCue, questionEditor, saveBankQuestion,
} from '../src/lib/server/bancos-preguntas.mjs';
import { migrateDatabase } from '../src/lib/server/migrations.mjs';
import { answerVideoQuestion, startVideoQuestion } from '../src/lib/server/preguntas-video.mjs';
import { getReputation } from '../src/lib/server/reputacion.mjs';
import { seedDemo } from '../src/lib/server/seed.mjs';

test('P1 actualiza un banco P0, protege la edición, corrige por aparición y observa reproducción', async (t) => {
  const db = await PGlite.create();
  t.after(() => db.close());
  await db.exec(`CREATE SCHEMA academy;
    CREATE TABLE academy.schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());`);
  await db.exec(await readFile(new URL('../migrations/001-academy.sql', import.meta.url), 'utf8'));
  await db.query("INSERT INTO academy.schema_migrations (id) VALUES ('001-academy')");
  await seedDemo(db, { local: true });

  const academia = createAcademia(db);
  const alumno = 'alumna-demo';
  const course = 'pintura';
  const withEdit = (work, actor = 'docente-demo', courseId = course) => academia.withCourseAccess(actor, courseId, 'edit', work);
  const withVideo = (work, videoId = 'pinceladas', actor = alumno) => academia.withVideoAccess(actor, course, videoId, work);
  await withVideo((tx, { video }) => answerQuestion(tx, alumno, video.id, { questionId: 'pinceladas-pregunta', optionId: 'b' }));
  await migrateDatabase(db);
  await migrateDatabase(db);

  await t.test('en una actualización conserva respuestas P0 y el editor solo se abre para el docente asignado', async () => {
    const result = await withEdit(questionEditor);
    const question = result.questions.find(({ id }) => id === 'p0:pinceladas-pregunta');
    assert.ok(question);
    assert.equal(question.correctOptionId, 'b');
    assert.equal(result.cues.find(({ bankId }) => bankId === question.bankId)?.atSeconds, 5);
    const { rows: [legacy] } = await db.query('SELECT option_id FROM academy.question_answers WHERE user_id = $1', [alumno]);
    assert.equal(legacy?.option_id, 'b');
    assert.equal((await getReputation(db, alumno)).video, 0);
    await assert.rejects(withEdit(questionEditor, alumno), { status: 403 });
    await assert.rejects(withEdit(questionEditor, 'admin-demo'), { status: 403 });
  });

  let bankId;
  let questionId;
  let cueId;
  const definition = { prompt: '¿Qué técnica se está mostrando?', options: ['Mecánica', 'Pintura'], correct: 2, feedback: 'Observa las pinceladas.' };

  await t.test('el mismo banco sirve para un tema y un segmento y mantiene las claves fuera de la lección', async () => {
    bankId = await withEdit((tx, current) => createQuestionBank(tx, current, 'Técnicas de pintura'));
    questionId = await withEdit((tx, current) => saveBankQuestion(tx, current, { bankId, ...definition }));
    cueId = await withEdit((tx, current) => createQuestionCue(tx, current, { bankId, topicId: 'tecnica', atSeconds: 8, everySeconds: 5 }));
    const segmentCue = await withEdit((tx, current) => createQuestionCue(tx, current,
      { bankId, videoId: 'pinceladas', atSeconds: 12, segmentStart: 10, segmentEnd: 18, everySeconds: 2 }));
    const first = await academia.getVideo(alumno, course, 'pinceladas');
    const second = await academia.getVideo(alumno, course, 'formas');
    assert.deepEqual(first.questions.find(({ id }) => id === segmentCue),
      { id: segmentCue, atSeconds: 12, everySeconds: 2, untilSeconds: 18 });
    assert.ok(first.questions.some(({ id }) => id === cueId));
    assert.ok(second.questions.some(({ id }) => id === cueId));
    assert.ok(!second.questions.some(({ id }) => id === segmentCue));
    const other = await academia.getVideo(alumno, course, 'comparacion');
    assert.ok(!other.questions.some(({ id }) => id === cueId));
    await assert.rejects(withEdit((tx, current) => createQuestionCue(tx, current,
      { bankId, videoId: 'diferencial', atSeconds: 8 })), { status: 404 });
    await assert.rejects(withEdit((tx, current) => createQuestionCue(tx, current,
      { bankId, videoId: 'pinceladas', atSeconds: 21.84 })), { status: 400 });
    await assert.rejects(withEdit((tx, current) => saveBankQuestion(tx, current,
      { bankId, ...definition }), 'docente-demo', 'mecanica'), { status: 404 });
  });

  await t.test('una aparición congelada se corrige una vez y el vídeo concede hasta tres puntos', async () => {
    const start = (requestId = randomUUID(), videoId) => withVideo(
      (tx, { video }) => startVideoQuestion(tx, alumno, video, { cueId, requestId }), videoId,
    );
    const answer = (appearanceId, optionId, videoId, actor = alumno) => withVideo(
      (tx, { video }) => answerVideoQuestion(tx, actor, video, { appearanceId, optionId }), videoId, actor,
    );
    const requestId = randomUUID();
    const appearance = await start(requestId);
    assert.deepEqual(Object.keys(appearance).sort(), ['id', 'options', 'prompt']);
    assert.deepEqual(await start(requestId), appearance);
    await withEdit((tx, current) => saveBankQuestion(tx, current,
      { bankId, questionId, expectedVersion: 1, ...definition, correct: 1, prompt: 'Versión nueva' }));
    assert.deepEqual(await start(requestId), appearance);
    await assert.rejects(answer(appearance.id, '2', 'formas'), { status: 404 });
    await assert.rejects(answer(appearance.id, '2', undefined, 'docente-demo'), { status: 404 });
    assert.deepEqual(await answer(appearance.id, '2'), { correct: true, feedback: definition.feedback, points: 1 });
    assert.deepEqual(await answer(appearance.id, '1'), { correct: true, feedback: definition.feedback, points: 1 });
    const fresh = await Promise.all([start(), start(), start(), start()]);
    assert.ok(fresh.every(({ prompt }) => prompt === 'Versión nueva'));
    await withEdit((tx, current) => archiveBankQuestion(tx, current, questionId, 2));
    await assert.rejects(start(), { status: 404 });
    const results = await Promise.all(fresh.map(({ id }) => answer(id, '1')));
    assert.equal(results.filter(({ correct }) => correct).length, 4);
    assert.equal(results.reduce((sum, { points }) => sum + points, 0), 2);
    assert.equal((await getReputation(db, alumno)).video, 3);
  });

  await t.test('el marcado manual deja las observaciones intactas y un reenvío no las duplica', async () => {
    const track = (input) => withVideo((tx, { video }) => saveProgress(tx, alumno, video, input));
    const manuallySeen = await withVideo((tx, { video }) => saveSeen(tx, alumno, video.id, { seen: true, revision: 0 }));
    assert.equal(manuallySeen.seenOrigin, 'manual');
    assert.equal((await db.query('SELECT * FROM academy.video_observation_batches')).rows.length, 0);
    const progress = { resumeSeconds: 6, intervals: [[0, 6]], ended: false, started: true };
    const observation = { id: randomUUID(), ...progress, pauses: 1, seeks: 2, replays: 1, rates: [1, 1.25],
      visibleSeconds: 8, hiddenSeconds: 1, idleSeconds: 2 };
    const input = { ...progress, revision: 1, observations: [observation] };
    await track(input);
    await track(input);
    await assert.rejects(track({ ...input, observations: [{ ...observation, idleSeconds: 20 }] }), { status: 400 });
    const { rows } = await db.query('SELECT subject_id, video_id, observation FROM academy.video_observation_batches');
    assert.equal(rows.length, 1);
    assert.notEqual(rows[0].subject_id, alumno);
    assert.equal(rows[0].video_id, 'pinceladas');
    const { id, ...metrics } = observation;
    assert.deepEqual(rows[0].observation, metrics);
  });
});

test('las repeticiones de preguntas quedan dentro de su segmento', () => {
  const rule = { id: 'cue', atSeconds: 5, everySeconds: 3, untilSeconds: 15 };
  assert.equal(preguntaAlAvanzar([rule], [7, 9]), rule);
  assert.equal(preguntaAlAvanzar([rule], [11, 14]), rule);
  assert.equal(preguntaAlAvanzar([rule], [14, 18]), null);
  assert.equal(preguntaAlAvanzar([{ atSeconds: 0 }], [0, 0.2])?.atSeconds, 0);
});

test('separa el tiempo visible, oculto y en pausa con un único reloj', () => {
  const track = crearObservacion();
  track.medir(0, true, true);
  track.medir(1000, true, false);
  track.medir(2500, false, false);
  track.medir(3000, true, false);
  track.registrarVelocidad(1.25);
  track.registrarVelocidad(1.25);
  track.registrarSalto();
  const data = { resumeSeconds: 4, intervals: [[1, 4]], ended: false, started: true };
  assert.deepEqual(track.extraer(data, () => 'prueba'), {
    id: 'prueba', ...data, visibleSeconds: 2.5, hiddenSeconds: 0.5, idleSeconds: 1,
    pauses: 0, seeks: 1, replays: 0, rates: [1.25],
  });
  assert.equal(track.extraer({ ended: false, started: false, intervals: [] }), null);
});
