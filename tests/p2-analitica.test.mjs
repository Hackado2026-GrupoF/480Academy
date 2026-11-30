import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { createAcademia } from '../src/lib/server/academia.mjs';
import {
  generateCourseReports, getLearnerSummary, getMetricsOverview, previewMetricsReset, recalibrateCourse, resetMetrics,
} from '../src/lib/server/analitica.mjs';
import { migrateDatabase } from '../src/lib/server/migrations.mjs';
import { recordCourseObservation } from '../src/lib/server/observaciones.mjs';
import { recommendationScores } from '../src/lib/server/recomendaciones.mjs';
import { seedDemo } from '../src/lib/server/seed.mjs';
import { dayMilliseconds, featuresBefore } from '../src/lib/domain/modelo-aprendizaje.mjs';

const student = 'alumna-demo';
const teacher = 'docente-demo';
const admin = 'admin-demo';
const courseId = 'pintura';

test('el corte ignora resultados futuros y cuenta tramos solapados una sola vez', () => {
  const cutoff = 40 * dayMilliseconds;
  const events = [
    { time: cutoff - 6 * dayMilliseconds, kind: 'playback', payload: { videoId: 'a', intervals: [[0, 10]], visibleSeconds: 8 } },
    { time: cutoff - 5 * dayMilliseconds, kind: 'playback', payload: { videoId: 'a', intervals: [[5, 15]], visibleSeconds: 7 } },
    { time: cutoff - 4 * dayMilliseconds, kind: 'video_mark', payload: { videoId: 'b', seen: true } },
    { time: cutoff - 3 * dayMilliseconds, kind: 'question_answer', payload: { correct: false } },
    { time: cutoff - 2 * dayMilliseconds, kind: 'question_shown', payload: {} },
    { time: cutoff, kind: 'assessment', payload: { kind: 'initial', score: 100 } },
  ];
  assert.deepEqual(featuresBefore(events, cutoff), {
    features: [3, null, 15, 15, 1, 0, null, null],
    enough: true, initial: undefined,
  });
});

test('captura, reinstalación reversible, recalibración y resumen usan el mismo conjunto de métricas', async (t) => {
  const db = await PGlite.create();
  t.after(() => db.close());
  await migrateDatabase(db);
  await seedDemo(db, { local: true });
  const academy = createAcademia(db);
  const overview = () => db.transaction((tx) => getMetricsOverview(tx, { courseId }));
  const preview = () => db.transaction((tx) => previewMetricsReset(tx, { seed: 'prueba-p2' }));
  const summary = (id, actor = teacher) => academy.withCourseAccess(actor, courseId, 'edit',
    (tx) => getLearnerSummary(tx, courseId, id));
  await db.transaction(async (tx) => {
    await recordCourseObservation(tx, student, courseId);
    await recordCourseObservation(tx, student, courseId);
  });
  assert.equal((await overview()).observed, 1);
  await assert.rejects(summary(student, admin), { status: 403 });
  assert.equal((await summary(student)).kind, 'insufficient');

  await db.query(`
    INSERT INTO academy.assessment_attempts (id, user_id, course_id, kind, version_id, request_id,
      attempt_number, answers, score_bps, passed)
    VALUES ('real-test', $1, $2, 'final', 'pintura-final-demo', $3, 1, '[0]', 8500, true)
  `, [student, courseId, randomUUID()]);
  assert.equal((await overview()).observed, 2);
  assert.deepEqual(await summary(student).then(({ kind, score }) => ({ kind, score })), { kind: 'observed', score: 85 });

  const stale = await preview();
  await db.exec(`
    INSERT INTO academy.users (id, email, name)
    SELECT 'synthetic-' || n, 'cohorte-' || n || '@480academy.example', 'Alumno de ensayo ' || n
    FROM generate_series(1, 72) AS n;
    INSERT INTO academy.analytics_subjects (user_id, subject_id)
    SELECT 'synthetic-' || n, ('aaaaaaaa-0000-4000-8000-' || lpad(to_hex(n), 12, '0'))::uuid
    FROM generate_series(1, 72) AS n;
    INSERT INTO academy.read_grants (user_id, course_id)
    SELECT 'synthetic-' || n, 'pintura' FROM generate_series(1, 72) AS n;
  `);
  const apply = (data, actorId = admin) => db.transaction((tx) => resetMetrics(tx, { ...data, actorId }));
  await assert.rejects(apply(stale), { status: 409 });
  const current = await preview();
  await assert.rejects(apply(current, teacher), { status: 403 });
  assert.equal((await overview()).observed, 2);
  await assert.rejects(db.transaction(async (tx) => {
    await resetMetrics(tx, { ...current, actorId: admin });
    throw new Error('Fallo simulado tras escribir');
  }), /Fallo simulado/u);
  assert.equal((await overview()).observed, 2);
  assert.equal((await overview()).seeded, 0);

  const first = await apply(current);
  const replay = await apply(current);
  assert.deepEqual(replay, { ...first, replayed: true });
  assert.ok(first.inserted > 1000);
  assert.equal(first.learners, 76);
  assert.equal((await overview()).observed, 0);
  assert.ok((await overview()).seeded > 0);
  await db.transaction((tx) => recordCourseObservation(tx, student, courseId));
  const combined = await overview();
  assert.equal(combined.observed, 1);
  assert.equal(combined.total, combined.seeded + combined.observed);
  assert.equal(combined.lastReset.runId, first.runId);
  assert.equal((await summary(student)).score, 85);

  const version = await db.transaction((tx) => recalibrateCourse(tx, courseId));
  assert.equal(version.statistics.success.state, 'validated', JSON.stringify(version.statistics.success));
  assert.ok(version.statistics.comparable >= 10);
  assert.ok(version.statistics.associations.length);
  const missing = await db.transaction((tx) => recalibrateCourse(tx, 'mecanica'));
  assert.equal(missing.active, false);
  const enrolled = Array.from({ length: 8 }, (_, index) => `synthetic-${index + 1}`);
  const summaries = await Promise.all(enrolled.map((learnerId) => summary(learnerId)));
  const estimated = summaries.find(({ kind }) => kind === 'estimated');
  assert.equal(estimated?.modelVersion, version.number);
  assert.deepEqual(Object.keys(estimated).sort(), ['confidence', 'cutoff', 'kind', 'modelVersion', 'score']);
  await assert.rejects(summary('docente-dos'), { status: 404 });
  const report = await db.transaction((tx) => generateCourseReports(tx, courseId));
  assert.equal(report.generated, 73);
  const repeated = await db.transaction((tx) => generateCourseReports(tx, courseId, { cutoff: report.cutoff }));
  assert.equal(repeated.generated, 0);

  await db.query(
    "INSERT INTO academy.profile_interests (user_id, interests) VALUES ($1, ARRAY['pintura'])", [student],
  );
  const cards = [
    { id: courseId, kind: 'thematic', title: 'Pintura', published_at: '2026-01-01' },
    { id: 'mecanica', kind: 'flat', title: 'Mecánica', published_at: '2026-01-01' },
  ];
  const firstScores = await db.transaction((tx) => recommendationScores(tx, student, cards));
  const secondScores = await db.transaction((tx) => recommendationScores(tx, student, [...cards].reverse()));
  assert.deepEqual(firstScores, secondScores);
  assert.ok(firstScores.get(courseId) > firstScores.get('mecanica'));
});
